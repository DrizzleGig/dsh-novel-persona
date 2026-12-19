import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";
import { containsQuote, ngramOverlap, truncate } from "./core/text.mjs";
import { tagsByIds } from "./tags.mjs";

export const CRAFT_DIMENSIONS = Object.freeze(["speech", "dialogue", "stress", "narration", "scene", "ooc"]);

const DIMENSION_LABELS = Object.freeze({
  speech: "语言指纹",
  dialogue: "对话行为",
  stress: "压力反应",
  narration: "叙述处理",
  scene: "场景语法",
  ooc: "OOC 反例",
});

/**
 * Learn candidate patterns from a saved search run.
 * Deterministic validation runs after the model; nothing is auto-confirmed.
 * @param {{ store: import("./store.mjs").PersonaStore; projectId: string; search: any; tags: any[]; cards?: any[]; llmJson?: (system: string, user: string) => Promise<any> }} input
 */
export async function learnFromSearch(input) {
  input.signal?.throwIfAborted();
  const search = input.search;
  if (!search?.searchId) fail("bad-args", "缺少 searchId。");
  const projectId = String(input.projectId || "");
  if (!projectId) fail("bad-args", "缺少 projectId。");
  const tags = Array.isArray(input.tags) && input.tags.length ? input.tags : tagsByIds(search.tags || []);
  const sources = (search.sources || []).slice(0, 5);
  if (!sources.length) fail("not-found", "这次检索没有可学习的来源。");

  let rawPatterns = [];
  let modelResponded = false;
  let modelError = "";
  if (!sources.some(s => s.snippet?.trim())) {
    modelError = "仅有链接，没有能归属到作品的摘要";
  } else if (typeof input.llmJson === "function") {
    try {
      const reply = await input.llmJson(systemPrompt(), userPrompt(tags, sources), input.signal);
      modelResponded = true;
      rawPatterns = Array.isArray(reply?.patterns) ? reply.patterns : [];
    } catch (error) {
      rawPatterns = [];
      input.signal?.throwIfAborted();
      modelError = String(error?.message ?? error);
      // Fall through to deterministic drafting; caller sees degraded/fallback note.
    }
  }

  input.signal?.throwIfAborted();
  const accepted = [];
  const rejected = [];
  for (const raw of rawPatterns.slice(0, 30)) {
    const result = validateCandidate(raw, { sources, tags, projectId });
    if (result.ok) accepted.push(result.pattern);
    else rejected.push({ reason: result.reason, raw: safeRaw(raw) });
  }

  const modelUsed = accepted.length > 0;
  if (!modelUsed) {
    for (const source of sources.slice(0, 3)) {
      for (const tag of tags.slice(0, 5)) {
        const pattern = fallbackPattern(tag, source, projectId);
        if (!pattern.evidence.length) {
          pattern.reference = { url: source.url, title: source.title || "", searchPage: source.searchPage || "" };
        }
        accepted.push(pattern);
      }
    }
  }

  const saved = [];
  let deduped = 0;
  // A different job may have saved the same candidates during the model call.
  await input.store.withProjectLock(projectId, async () => {
    input.signal?.throwIfAborted();
    await input.store.getProject(projectId);
    const seen = new Set((await input.store.listCraft(projectId)).map(craftKey));
    for (const pattern of accepted.slice(0, 30)) {
      const key = craftKey(pattern);
      if (seen.has(key)) {
        deduped += 1;
        continue;
      }
      seen.add(key);
      input.signal?.throwIfAborted();
      pattern.searchId = search.searchId;
      const save = () => input.store.saveCraft(projectId, pattern);
      if (input.commit) await input.commit(save);
      else await save();
      saved.push(pattern);
    }
  });
  return {
    searchId: search.searchId,
    patterns: saved,
    rejected,
    modelUsed,
    modelResponded,
    deduped,
    degraded: modelUsed ? null : modelResponded
      ? "模型未返回可采纳的写法，已改用标签和摘要生成候选。"
      : `未使用模型${modelError ? `（${modelError}）` : ""}，仅生成标签模板，请核对来源。`,
  };
}

function craftKey(pattern) {
  const evidence = pattern.evidence?.[0] || {};
  return [
    pattern.dimension,
    pattern.when,
    pattern.does,
    pattern.antiPattern,
    evidence.url || evidence.sourceId || "",
    String(evidence.quote || "").slice(0, 40),
  ].join("|");
}

/**
 * @param {any} candidate
 * @param {{ sources: any[]; tags: any[] }} context
 */
export function validateCandidate(candidate, context) {
  if (!candidate || typeof candidate !== "object") return { ok: false, reason: "不是对象" };
  const when = String(candidate.when || "").trim();
  const does = String(candidate.does || "").trim();
  if (!when || !does) return { ok: false, reason: "缺 when/does" };
  const dimension = CRAFT_DIMENSIONS.includes(candidate.dimension) ? candidate.dimension : "dialogue";
  const evidence = [];
  if (Array.isArray(candidate.evidence) && candidate.evidence.length > 3) return { ok: false, reason: "单条候选最多三份证据" };
  for (const item of Array.isArray(candidate.evidence) ? candidate.evidence : []) {
    const sourceUrl = String(item?.sourceUrl || item?.url || candidate.sourceUrl || "").trim();
    const source = context.sources.find(entry => entry.url === sourceUrl);
    const quote = String(item?.quote || "").trim();
    if (!source || quote.length > 120 || !containsQuote(quote, source.snippet || "")) {
      return { ok: false, reason: "证据无法在来源摘要中定位或超过 120 字" };
    }
    evidence.push({
      evidenceId: newId("ev"),
      sourceKind: "web",
      sourceId: source.url,
      url: source.url,
      workTitle: source.title || "",
      quote,
      locator: "搜索摘要",
      accessedAt: new Date().toISOString(),
      license: "public-web-snippet",
    });
  }
  if (!evidence.length) return { ok: false, reason: "证据无法在来源摘要中定位" };
  const traitTags = resolveTraitTags(candidate.traitTags, context.tags);
  const soundsLike = String(candidate.soundsLike || "").trim().slice(0, 240);
  const overlap = soundsLike ? ngramOverlap(soundsLike, context.sources.map((item) => item.snippet || "")) : 0;
  if (overlap > 0.35) return { ok: false, reason: `soundsLike 与来源重合 ${(overlap * 100).toFixed(0)}%` };
  return {
    ok: true,
    pattern: {
      schemaVersion: 1,
      patternId: newId("cp"),
      projectId: String(context.projectId || ""),
      dimension,
      traitTags,
      when: truncate(when, 300),
      does: truncate(does, 300),
      soundsLike: truncate(soundsLike, 240),
      antiPattern: truncate(String(candidate.antiPattern || "").trim(), 240),
      evidence,
      confidence: Math.max(0, Math.min(1, Number(candidate.confidence) || 0.45)),
      sourceKind: "web-snippet",
      generatedBy: "model",
      revision: 1,
      license: "public-web-snippet",
      status: "candidate",
      note: String(candidate.note || "").slice(0, 300),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

function resolveTraitTags(rawTags, selected) {
  const ids = new Set((selected || []).map((tag) => tag.id));
  const labels = new Map((selected || []).map((tag) => [tag.label, tag.id]));
  const result = [];
  for (const raw of Array.isArray(rawTags) ? rawTags : []) {
    const value = String(raw || "").trim();
    if (!value) continue;
    if (ids.has(value)) result.push(value);
    else if (labels.has(value)) result.push(labels.get(value));
  }
  return result.length ? [...new Set(result)] : (selected || []).slice(0, 3).map((tag) => tag.id);
}

function fallbackPattern(tag, source, projectId) {
  const dimension = craftDimension(tag);
  const quote = chooseQuote(source.snippet, tag.label);
  const evidence = quote ? [{
    evidenceId: newId("ev"),
    sourceKind: "web",
    sourceId: source.url,
    url: source.url,
    workTitle: source.title || "",
    quote,
    locator: "搜索摘要",
    accessedAt: new Date().toISOString(),
    license: "public-web-snippet",
  }] : [];
  return {
    schemaVersion: 1,
    patternId: newId("cp"),
    projectId,
    dimension,
    traitTags: [tag.id],
    when: `${tag.label}相关的典型情境`,
    does: tag.craft?.[0] || tag.markers?.[0] || `按${tag.label}的方式行动`,
    soundsLike: "",
    antiPattern: tag.pitfalls?.[0] || "",
    evidence,
    confidence: 0.2,
    sourceKind: quote ? "web-snippet" : "tag-template",
    generatedBy: "template",
    revision: 1,
    license: quote ? "public-web-snippet" : "",
    status: "candidate",
    note: quote ? "标签模板，引用仅供核对，需作者确认。" : "仅有标签模板，缺少网页证据。",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function craftDimension(tag) {
  switch (tag.dimension) {
    case "speech": return "speech";
    case "stress": return "stress";
    case "emotion":
    case "social": return "dialogue";
    case "action":
    case "motivation": return "scene";
    case "flaw": return "ooc";
    default: return "narration";
  }
}

function chooseQuote(snippet, label) {
  const text = String(snippet || "").trim();
  if (!text) return "";
  const at = text.indexOf(label);
  const start = Math.max(0, at >= 0 ? at - 40 : 0);
  return text.slice(start, Math.min(text.length, start + 120)).trim();
}

function systemPrompt() {
  return [
    "你是中文小说的人设写法提取器。",
    "只提取“人设→写法”的候选模式，不写生产代码，不复制长段原文。",
    "输出 JSON：{patterns:[{dimension,traitTags,when,does,soundsLike,antiPattern,evidence:[{sourceUrl,quote}],confidence,note}]}。",
    "dimension 只能是 speech/dialogue/stress/narration/scene/ooc。",
    "每条候选最多三份证据。evidence.quote 必须是对应来源摘要中的原句，≤120 字。找不到就丢弃该条。",
    "soundsLike 必须是抽象后的新例句，不得照抄原文。",
  ].join("\n");
}

function userPrompt(tags, sources) {
  return [
    `标签：${tags.map((tag) => `${tag.label}(${tag.id})`).join("、")}`,
    "来源：",
    ...sources.map((source, index) => `${index + 1}. ${source.title || ""} | ${source.url}\n摘要：${source.snippet || ""}`),
    "请给 3–8 条候选；每条都要能回指来源摘要。",
  ].join("\n");
}

function safeRaw(raw) {
  try {
    return JSON.parse(JSON.stringify(raw));
  } catch {
    return String(raw);
  }
}

export { DIMENSION_LABELS };
