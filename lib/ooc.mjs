import { activeConstraints, incompatiblePairs, selectCast } from "./constraints.mjs";
import { chapterNumber } from "./schema.mjs";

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
function attributed(before, card, cards, knowledge) {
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
  return matches.includes(card.personaId) && new Set(matches).size === 1;
}

function locate(text, term, card, cards, knowledge = false) {
  if (!term) return null;
  const source = text.toLowerCase();
  const phrase = term.toLowerCase();
  let uncertain = null;
  for (let at = source.indexOf(phrase); at >= 0; at = source.indexOf(phrase, at + phrase.length)) {
    const before = text.slice(Math.max(0, at - 240), at);
    if (knowledge && isNegated(before)) continue;
    const found = {
      offset: at, context: text.slice(Math.max(0, at - 20), at + term.length + 20),
      needsReview: !!card && !attributed(before, card, cards, knowledge),
    };
    if (!found.needsReview) return found;
    uncertain ??= found;
  }
  return uncertain;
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
  const seen = new Set();
  const push = (item) => {
    const key = `${item.kind}:${item.personaId || ""}:${item.constraintId || ""}:${item.quote}`;
    if (seen.has(key)) return;
    seen.add(key);
    violations.push(item);
  };

  for (const rule of active) {
    if (!isProhibitive(rule.statement, rule.kind)) continue;
    for (const phrase of extractQuoted(rule.statement)) {
      const card = rule.scope === "book" ? null : cards.find(c => c.personaId === rule.targetId);
      const hit = locate(text, phrase, card, all, rule.kind === "knowledge");
      if (!hit) continue;
      const unknownRange = chapter == null && !!(rule.fromChapter || rule.toChapter);
      push({
        ...hit, kind: "constraint-quote",
        constraintId: rule.constraintId,
        personaId: rule.targetId || "",
        quote: phrase,
        reason: (unknownRange ? `章号未知，请核对适用范围（${rule.fromChapter || "开篇"} 至 ${rule.toChapter || "结尾"}）`
          : hit.needsReview ? "待核对说话人或行为人：" : "触发约束：") + rule.statement,
        severity: !unknownRange && !hit.needsReview && rule.strength === "hard" ? "blocker" : "warning",
        suggestion: "回到人设/约束确认这是否是本章破例；如破例请登记例外，不要静默放过。",
      });
    }
  }

  for (const card of cards) {
    for (const word of card.speech?.tabooWords || []) {
      const hit = locate(text, word, card, all);
      if (!hit) continue;
      push({
        ...hit, kind: "taboo-word",
        constraintId: "",
        personaId: card.personaId,
        quote: word,
        reason: `${card.name} 的说话禁忌：${word}`,
        severity: "warning",
        suggestion: "换称呼/换说法，或确认这是有意破例。",
      });
    }
  }

  for (const card of cards) {
    const reveal = Number(card.knowledge?.revealAtChapter);
    for (const term of card.knowledge?.doesNotKnow || []) {
      const hit = locate(text, term, card, all, true);
      if (!hit) continue;
      const beforeReveal = chapter != null && chapter < reveal && !hit.needsReview;
      push({
        ...hit, kind: "knowledge-leak",
        constraintId: "",
        personaId: card.personaId,
        quote: term,
        reason: hit.needsReview || (chapter != null && reveal > 0 && chapter >= reveal)
          ? `请核对${card.name} 是否知晓「${term}」及当前叙述视角。`
          : `${card.name} 的知识边界包含「${term}」。`,
        severity: beforeReveal ? "blocker" : "warning",
        suggestion: beforeReveal
          ? `第 ${reveal} 章前不能揭示；改成不知道/误解，或把揭示章调整后再写。`
          : "确认这是揭示章；若仍是早期章节，请改成不知道/误解。",
      });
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

  violations.sort((a, b) => (a.severity === "blocker" ? 0 : 1) - (b.severity === "blocker" ? 0 : 1));
  return {
    violations,
    stats: {
      blockers: violations.filter((item) => item.severity === "blocker").length,
      warnings: violations.filter((item) => item.severity === "warning").length,
    },
    note: "0.2 确定性 OOC 检查：只命中可验证的约束引文、说话禁忌、知识边界与互斥标签；不改正文，也不替代作者/模型复核。",
    checkedAt: new Date().toISOString(),
  };
}
