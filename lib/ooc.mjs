import { activeConstraints, incompatiblePairs, selectCast } from "./constraints.mjs";
import { chapterNumber, knowledgeFacts, knowledgeState } from "./timeline.mjs";
import { sha256 } from "./core/ids.mjs";
import { fail } from "./core/errors.mjs";

/** @param {string} text */
export function extractQuoted(text) {
  const value = String(text || "");
  const matches = [...value.matchAll(/[「“"]([^」”"]{1,40})[」”"]/g)].map((match) => match[1]);
  return [...new Set(matches)];
}

function isProhibitive(statement, kind) {
  const text = String(statement || "");
  if (/(禁止|不[得许准要]|不能|绝不|严禁|避免|别说|不可|切勿|不得|不说|不叫|不喊)/.test(text)) return true;
  if (/(必须|应当|应该|需要|记得|允许|可以|称呼.+为|称.+作)/.test(text)) return false;
  return kind === "taboo";
}

function isNegated(before) {
  return /(不知道|不知|不晓得|未提及|没提过|并不知情)$/.test(before) &&
    !/(不是|并非|并不是)(不知道|不知|不晓得)$/.test(before);
}

// Only a named subject attached to a speech/thought cue is strong evidence.
// Merely being the sole character in the cast does not establish attribution.
function speaker(before, cards, knowledge) {
  const quoted = before.match(/(?:^|[。！？；\n，,」”])\s*([^。！？；\n，,「“」”"]{1,80})[「“"][^「“」”"]*$/u);
  const clause = quoted ? quoted[1] : before.split(/[。！？；\n，,「“」”"]/u).at(-1).trim();
  const matches = [];
  for (const c of cards) {
    for (const name of [c.name, ...(c.aliases || [])]) {
      if (!name || !clause.startsWith(name)) continue;
      const tail = clause.slice(name.length);
      const cue = quoted
        ? /^(?:(?:对|向|冲|朝)[^，。！？：:]{1,20}?)?(?:轻声|低声|沉声|冷声|大声|笑着|缓缓)?(?:说道?|问道?|答道?|笑道|道|喊道?|叫道?|开口|回应|回答)\s*[：:]?\s*$/.test(tail) || /^[：:]$/.test(tail)
        : knowledge && /^(?:早已|已|终于|本就|其实|才)?(?:知道|得知|想起|记得|明白|发现|熟悉|知晓)(?:了)?$/.test(tail);
      if (cue) matches.push(c.personaId);
    }
  }
  return new Set(matches).size === 1 ? matches[0] : "";
}

function* locate(text, term, card, cards, knowledge = false) {
  if (!term) return;
  // Match the original string so UTF-16 offsets refer to the actual textarea.
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const match of text.matchAll(new RegExp(literal, "giu"))) {
    const at = match.index;
    const before = text.slice(Math.max(0, at - 240), at);
    if (knowledge && isNegated(before)) continue;
    const speakerId = speaker(before, cards, knowledge);
    yield {
      offset: at, length: match[0].length, speakerId,
      context: text.slice(Math.max(0, at - 20), at + match[0].length + 20),
      needsReview: !!card && speakerId !== card.personaId,
    };
  }
}

export function withReviews(result, reviews = {}) {
  const violations = result.violations.map(item => ({ ...item, review: reviews[item.hitId] || null }));
  const open = violations.filter(v => !v.review || v.review.status === "revise");
  return { ...result, violations, stats: {
    blockers: open.filter(v => v.severity === "blocker").length,
    warnings: open.filter(v => v.severity === "warning").length,
    pending: violations.filter(v => !v.review).length,
    revise: violations.filter(v => v.review?.status === "revise").length,
    dismissed: violations.length - open.length,
  } };
}

/**
 * Deterministic post-write OOC check. It deliberately does not rewrite text or
 * call a model: every result is a rule/phrase hit the author can verify.
 * @param {{ text: string; cards?: any[]; constraints?: any[]; chapter?: number }} input
 */
export function checkDraft(input = {}) {
  const text = String(input.text || "");
  const all = Array.isArray(input.cards) ? input.cards : [];
  const cards = selectCast(all, input.cast, input.includeDraft);
  const chapter = chapterNumber(input.chapter);
  const constraints = Array.isArray(input.constraints) ? input.constraints : [];
  const active = activeConstraints(constraints, {
    chapter,
    targetIds: cards.map((card) => card.personaId),
  }).filter((item) => (item.strength === "hard" || item.strength === "strong") &&
    (item.enforcement === undefined || item.enforcement === "check" || item.enforcement === "both"));

  const violations = [];
  const sourceHash = sha256(text);
  const seen = new Set();
  const push = (item, baseline) => {
    const hitId = sha256(JSON.stringify([sourceHash, chapter, item.kind, item.personaId, item.constraintId,
      item.quote, item.offset, item.speakerId, item.severity, baseline]));
    if (seen.has(hitId)) return;
    if (seen.size >= 2000) fail("bad-args", "命中超过 2000 处，请缩小出场人物范围或分段检查。");
    seen.add(hitId);
    violations.push({ ...item, hitId });
  };

  for (const rule of active) {
    if (!isProhibitive(rule.statement, rule.kind)) continue;
    for (const phrase of extractQuoted(rule.statement)) {
      const card = rule.scope === "book" ? null : cards.find(c => c.personaId === rule.targetId);
      const unknownRange = chapter == null && !!(rule.fromChapter || rule.toChapter);
      for (const hit of locate(text, phrase, card, all, rule.kind === "knowledge")) {
        push({
          ...hit, kind: "constraint-quote", constraintId: rule.constraintId, personaId: rule.targetId || "", quote: phrase,
          reason: (unknownRange ? `章号未知，请核对适用范围（${rule.fromChapter || "开篇"} 至 ${rule.toChapter || "结尾"}）`
            : hit.needsReview ? "待核对说话人或行为人：" : "触发约束：") + rule.statement,
          severity: !unknownRange && !hit.needsReview && rule.strength === "hard" ? "blocker" : "warning",
          suggestion: "核对原句，确认是否需要改写，或仅将这一处标为本章例外。",
        }, [rule.revision, rule.statement]);
      }
    }
  }

  for (const card of cards) {
    for (const word of card.speech?.tabooWords || []) {
      for (const hit of locate(text, word, card, all)) {
        push({
          ...hit, kind: "taboo-word", constraintId: "", personaId: card.personaId, quote: word,
          reason: `${card.name} 的说话禁忌：${word}`, severity: "warning",
          suggestion: "核对说话人，考虑换称呼或换说法。",
        }, card.revision);
      }
    }
    for (const fact of knowledgeFacts(card.knowledge)) {
      const state = knowledgeState(fact, chapter);
      if (state === "known") continue;
      const reveal = fact.knownChapter || fact.plannedChapter;
      const readerOnly = chapter != null && fact.readerChapter && chapter >= fact.readerChapter;
      for (const hit of locate(text, fact.term, card, all, true)) {
        const blocked = state === "hidden" && !hit.needsReview;
        push({
          ...hit, kind: "knowledge-leak", constraintId: "", personaId: card.personaId, quote: fact.term,
          reason: (readerOnly ? "读者已知。" : "") + (state === "hidden"
            ? `${card.name} 在第 ${reveal} 章前不应知晓「${fact.term}」。`
            : `请核对${card.name} 是否知晓「${fact.term}」及当前叙述视角。`),
          severity: blocked ? "blocker" : "warning",
          suggestion: hit.needsReview ? "先核对本句归属，旁白和其他人物可能知情。"
            : state === "hidden" ? "核对时间线，检查是否提前泄露。" : "实际知情后，在人物时间线记录确认章。",
        }, [card.revision, reveal]);
      }
    }
  }

  for (const card of cards) {
    for (const [tag, other] of incompatiblePairs(card.tags, input.tags)) {
      push({
        kind: "tag-conflict",
        constraintId: "",
        personaId: card.personaId,
        quote: `${tag.label} + ${other.label}`,
        reason: `${card.name} 同时勾选了互斥标签：「${tag.label}」与「${other.label}」。`,
        severity: "warning",
        suggestion: "保留更贴合本书的一个，或在人物卡里写明为什么能并存。",
      });
    }
  }

  violations.sort((a, b) => (a.severity === "blocker" ? 0 : 1) - (b.severity === "blocker" ? 0 : 1) ||
    (a.offset ?? Infinity) - (b.offset ?? Infinity));
  return withReviews({
    violations, sourceHash, chapter,
    note: "逐处核对原词和标签冲突。说话人是推测，复核结果只针对本章这份草稿，不改写正文。",
    checkedAt: new Date().toISOString(),
  });
}
