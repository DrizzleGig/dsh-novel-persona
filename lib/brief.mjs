import { ROLE_LABELS, chapterNumber } from "./schema.mjs";
import { atChapter } from "./timeline.mjs";
import { constraintsForBrief, detectConflicts, LEVEL_LABELS, sortConstraints, selectCast } from "./constraints.mjs";

/**
 * Build the compact writing brief consumed by persona_brief / kit.
 * Read-only: never mutates cards, constraints or craft.
 * @param {{
 *   project: any;
 *   cards?: any[];
 *   constraints?: any[];
 *   craft?: any[];
 *   relations?: any[];
 *   chapter?: number;
 *   cast?: string[];
 *   includeDraft?: boolean;
 *   maxChars?: number;
 * }} input
 */
export function buildBrief(input) {
  const project = input.project;
  if (!project?.projectId) throw new Error("buildBrief 需要 project。");
  const chapter = chapterNumber(input.chapter);
  const maxChars = Math.max(600, Math.min(20000, Number(input.maxChars) || 6000));
  const includeDraft = input.includeDraft === true;
  const tagMap = new Map((Array.isArray(input.tags) ? input.tags : []).map((tag) => [tag.id, tag]));
  const allCards = Array.isArray(input.cards) ? input.cards : [];
  const selected = selectCast(allCards, input.cast, includeDraft).map(card => atChapter(card, chapter));
  const targetIds = selected.map((card) => card.personaId);
  const constraints = constraintsForBrief(input.constraints || [], { chapter, targetIds });
  const hard = constraints.filter((item) => item.strength === "hard");
  const strong = constraints.filter((item) => item.strength === "strong");
  const soft = constraints.filter((item) => item.strength === "soft");
  const conflicts = detectConflicts({ cards: selected, constraints, tags: input.tags });
  const craft = (input.craft || []).filter((item) => item.status === "confirmed").slice(0, 16);
  const relations = (input.relations || []).filter(item => item.status !== "archived" && targetIds.includes(item.fromPersonaId));
  const protectedIds = new Set(hard.map(rule => rule.targetId));
  const order = card => card.role === "protagonist" ? 0 : protectedIds.has(card.personaId) ? 1 : 2;
  const ranked = [...selected].sort((a, b) => order(a) - order(b));
  const detailsFor = input.cast?.length ? ranked : ranked.slice(0, 8);
  const omittedCast = ranked.slice(detailsFor.length).map(c => ({ personaId: c.personaId, name: c.name }));

  const json = {
    schemaVersion: 1,
    projectId: project.projectId,
    title: project.title,
    chapter,
    cast: selected.map((card) => ({ personaId: card.personaId, name: card.name, role: card.role, status: card.status })),
    omittedCast,
    characterHardRules: hard.filter(r => r.scope !== "book").map(r => ({ ...ruleJson(r), targetId: r.targetId })),
    bookRules: constraints.filter((item) => item.scope === "book").map(ruleJson),
    characters: detailsFor.map((card) => characterJson(card, hard, strong, soft, tagMap)),
    relationships: relations.map((relation) => ({
      relationId: relation.relationId,
      fromPersonaId: relation.fromPersonaId,
      toName: relation.toName,
      address: relation.address,
      attitude: relation.attitude,
      boundary: relation.boundary,
      secret: relation.secret,
      level: relation.level,
      strength: relation.strength,
    })),
    craft: craft.map((item) => ({
      patternId: item.patternId,
      dimension: item.dimension,
      traitTags: item.traitTags || [],
      when: item.when,
      does: item.does,
      soundsLike: item.soundsLike,
      antiPattern: item.antiPattern,
    })),
    conflicts: conflicts.map((item) => ({
      conflictId: item.conflictId,
      kind: item.kind,
      label: item.label,
      a: item.a,
      b: item.b,
      reason: item.reason,
      resolution: item.resolution,
    })),
    revision: Number(project.revision) || 1,
    generatedAt: new Date().toISOString(),
    truncated: omittedCast.length > 0,
  };

  const blocks = [];
  const bookRules = hard.filter((item) => item.scope === "book");
  if (bookRules.length) {
    blocks.push({
      priority: 1,
      text: `## 本书铁律（硬约束，不可违反）\n${bookRules.map((rule) => `- [${shortId(rule.constraintId)}] ${ruleText(rule)}`).join("\n")}`,
    });
  }

  const characterRules = hard.filter(rule => rule.scope !== "book");
  if (characterRules.length) {
    const names = new Map(selected.map(card => [card.personaId, displayName(card)]));
    const lines = characterRules.map(rule => `- ${names.get(rule.targetId)}：${ruleText(rule)}`);
    blocks.push({ priority: 1, text: `## 角色铁律\n${lines.join("\n")}` });
  }
  if (selected.length) {
    const parts = ["## 出场人物"];
    if (omittedCast.length) parts.push("省略人物详情（仍保留铁律）：" + omittedCast.map(c => c.name).join("、"));
    parts.push(...detailsFor.map(card => renderCharacter(card, strong, soft, tagMap)));
    blocks.push({ priority: 2, text: parts.join("\n\n") });
  }
  for (const [rules, label, priority] of [[strong, "全书强倾向", 3], [soft, "全书偏好", 7]]) {
    const lines = rules.filter(rule => rule.scope === "book").map(rule => `- ${ruleText(rule)}`);
    if (lines.length) blocks.push({ priority, text: `## ${label}\n${lines.join("\n")}` });
  }

  if (relations.length) {
    const lines = relations.map((relation) => {
      const from = selected.find((card) => card.personaId === relation.fromPersonaId)?.name || "某人";
      const bits = [relation.address ? `称呼「${relation.address}」` : "", relation.attitude, relation.boundary ? `边界：${relation.boundary}` : "", relation.secret ? `未说破：${relation.secret}` : ""].filter(Boolean);
      return `- ${from} → ${relation.toName}：${bits.join("；")}`;
    });
    blocks.push({ priority: 3, text: `## 关系规则\n${lines.join("\n")}` });
  }

  if (craft.length) {
    const lines = craft.map((item) => {
      const when = item.when ? `当${item.when}时` : "在对应情境";
      const does = item.does ? `，${item.does}` : "";
      const anti = item.antiPattern ? `；避免：${item.antiPattern}` : "";
      return `- ${when}${does}${anti}`;
    });
    blocks.push({ priority: 5, text: `## 写法提示（人设→行文）\n${lines.join("\n")}` });
  }

  if (conflicts.length) {
    const lines = conflicts.map((item) => `- [${item.label}] ${item.a?.text ?? ""} ↔ ${item.b?.text ?? ""}：${item.reason ?? ""}`);
    blocks.push({ priority: 6, text: `## 冲突/待裁决\n${lines.join("\n")}` });
  }

  let markdown = `# 人设简报 · 《${project.title}》${chapter ? ` · 第 ${chapter} 章` : ""}\n\n`;
  const ordered = blocks.sort((a, b) => a.priority - b.priority);
  const required = ordered.filter(b => b.priority === 1);
  const optional = ordered.filter(b => b.priority !== 1);
  markdown += required.map(b => b.text + "\n\n").join("");
  const details = optional.map(b => b.text).join("\n\n");
  if (markdown.trimEnd().length > maxChars) {
    // Do not silently cut a prohibition in half when hard rules alone exceed the budget.
    json.truncated = true;
    json.hardRulesExceedBudget = true;
    markdown += "> 铁律已超出预算，已完整保留铁律。";
  } else if (markdown.length + details.length > maxChars && details) {
    json.truncated = true;
    const notice = "\n\n> 简报已截断，铁律已保留。";
    const room = maxChars - markdown.length - notice.length;
    if (room >= 0) markdown += details.slice(0, room).trimEnd() + notice;
  } else {
    markdown += details;
  }
  return { markdown: markdown.trim(), json };
}

function ruleText(rule) {
  const range = rule.fromChapter || rule.toChapter ? `〔${rule.fromChapter || "开篇"} 至 ${rule.toChapter || "结尾"}〕` : "";
  return range + rule.statement;
}

function displayName(card) {
  return card.name + (card.status === "draft" ? "〔草稿〕" : "");
}

/** @param {any} card @param {any[]} strong @param {any[]} soft */
function renderCharacter(card, strong, soft, tagMap) {
  const tags = (card.tags || []).map((id) => tagMap.get(id) || { id, label: id, dimension: "" });
  const lines = [`### ${displayName(card)}（${ROLE_LABELS[card.role] || card.role}）`];
  if (card.summary) lines.push(`- 核心：${card.summary}`);
  if (tags.length) lines.push(`- 标签：${tags.map((tag) => `${tag.label}${card.tagIntensity?.[tag.id] ? `(${card.tagIntensity[tag.id]})` : ""}`).join("、")}`);
  if (card.speech?.register || card.speech?.sentenceLength) {
    lines.push(`- 说话：${[card.speech.register, card.speech.sentenceLength].filter(Boolean).join("；")}`);
  }
  if (card.speech?.addressForms) lines.push(`- 称呼：${card.speech.addressForms}`);
  if (card.speech?.tabooWords?.length) lines.push(`- 说话禁忌：${card.speech.tabooWords.join("、")}`);
  if (card.knowledge?.doesNotKnow?.length) lines.push(`- 不知道：${card.knowledge.doesNotKnow.join("、")}`);
  if (card.knowledge?.knows?.length) lines.push("- 已知：" + card.knowledge.knows.join("、"));
  const reader = card.knowledge?.timeline?.filter(f => f.readerKnows && f.state !== "known") || [];
  if (reader.length) lines.push("- 读者已知，人物尚未确认知情：" + reader.map(f => f.term).join("、"));
  if (card.knowledge?.verifyAfterReveal?.length) lines.push("- 已到揭示章，请核对是否知晓：" + card.knowledge.verifyAfterReveal.join("、"));
  const relations = (card.relations || []).filter((item) => item.targetName).slice(0, 8);
  if (relations.length) {
    lines.push(`- 关系：${relations.map((item) => {
      const bits = [
        item.address ? `称呼「${item.address}」` : "",
        item.attitude,
        item.boundary ? `边界：${item.boundary}` : "",
        item.secret ? `未说破：${item.secret}` : "",
      ].filter(Boolean);
      return `${item.targetName}${bits.length ? `（${bits.join("；")}）` : ""}`;
    }).join("、")}`);
  }
  const behavior = (card.behavior || []).slice(0, 5);
  for (const item of behavior) lines.push(`- 如果${item.when}，就${item.does}${item.antiPattern ? `；避免${item.antiPattern}` : ""}`);
  const tendencies = strong.filter((item) => item.targetId === card.personaId).slice(0, 4);
  if (tendencies.length) lines.push(`- 强倾向：${tendencies.map(ruleText).join("；")}`);
  const preferences = soft.filter((item) => item.targetId === card.personaId).slice(0, 3);
  if (preferences.length) lines.push(`- 偏好：${preferences.map(ruleText).join("；")}`);
  return lines.join("\n");
}

/** @param {any} card @param {any[]} hard @param {any[]} strong @param {any[]} soft */
function characterJson(card, hard, strong, soft, tagMap) {
  return {
    personaId: card.personaId,
    name: card.name,
    role: card.role,
    summary: card.summary,
    tags: (card.tags || []).map((id) => {
      const tag = tagMap.get(id);
      return tag
        ? { id: tag.id, label: tag.label, dimension: tag.dimension, summary: tag.summary, intensity: card.tagIntensity?.[id] || 3 }
        : { id, label: id, dimension: "", intensity: card.tagIntensity?.[id] || 3 };
    }),
    speech: card.speech,
    behavior: (card.behavior || []).slice(0, 8),
    knowledge: card.knowledge,
    relations: (card.relations || []).filter((item) => item.targetName).slice(0, 20),
    hardRules: hard.filter((item) => item.targetId === card.personaId).map(ruleJson),
    strongRules: strong.filter((item) => item.targetId === card.personaId).map(ruleJson),
    softRules: soft.filter((item) => item.targetId === card.personaId).map(ruleJson),
  };
}

/** @param {any} rule */
function ruleJson(rule) {
  return {
    constraintId: rule.constraintId,
    fromChapter: rule.fromChapter ?? null,
    toChapter: rule.toChapter ?? null,
    enforcement: rule.enforcement,
    scope: rule.scope,
    kind: rule.kind,
    statement: rule.statement,
    strength: rule.strength,
    level: rule.level,
    priority: rule.priority,
    exceptions: rule.exceptions || [],
  };
}

/** @param {string} id */
function shortId(id) {
  return String(id || "").replace(/^k_/, "").slice(0, 6).toUpperCase();
}

export { sortConstraints, LEVEL_LABELS };
