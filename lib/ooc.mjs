import { activeConstraints } from "./constraints.mjs";
import { tagsByIds } from "./tags.mjs";

/** @param {string} text */
export function extractQuoted(text) {
  const value = String(text || "");
  const matches = [...value.matchAll(/[「“"]([^」”"]{2,40})[」”"]/g)].map((match) => match[1]);
  return [...new Set(matches)];
}

function includesTerm(text, term, minLength = 2) {
  const source = String(text || "");
  const value = String(term || "").trim();
  if (value.length < minLength) return false;
  return source.toLowerCase().includes(value.toLowerCase());
}

/**
 * A knowledge term inside "他不知道自己的身世" is not a leak. Keep the check
 * conservative: if every occurrence is visibly negated, do not flag it.
 */
function hasUnnegatedOccurrence(text, term) {
  const source = String(text || "");
  const value = String(term || "").trim();
  if (!value) return false;
  let index = source.indexOf(value);
  let found = false;
  while (index >= 0) {
    const before = source.slice(Math.max(0, index - 12), index);
    const negated = /(不知道|不知|不晓得|未提及|没提过|并不知情)$/.test(before) &&
      !/(不是|并非|并不是)(不知道|不知|不晓得)$/.test(before);
    if (!negated) {
      found = true;
      break;
    }
    index = source.indexOf(value, index + value.length);
  }
  return found;
}

function isProhibitive(statement, kind) {
  const text = String(statement || "");
  if (kind === "taboo") return true;
  if (/(必须|应当|应该|需要|记得)/.test(text) && !/(禁止|不能|不得|绝不|不许|不要|避免|别)/.test(text)) return false;
  return true;
}

/**
 * Deterministic post-write OOC check. It deliberately does not rewrite text or
 * call a model: every result is a rule/phrase hit the author can verify.
 * @param {{ text: string; cards?: any[]; constraints?: any[]; chapter?: number }} input
 */
export function checkDraft(input = {}) {
  const text = String(input.text || "");
  const cards = Array.isArray(input.cards) ? input.cards : [];
  const constraints = Array.isArray(input.constraints) ? input.constraints : [];
  const active = activeConstraints(constraints, {
    chapter: input.chapter,
    targetIds: cards.map((card) => card.personaId),
  }).filter((item) => (item.strength === "hard" || item.strength === "strong") &&
    (item.enforcement === undefined || item.enforcement === "check" || item.enforcement === "both"));
  const tagMap = new Map((Array.isArray(input.tags) ? input.tags : []).map((tag) => [tag.id, tag]));
  const resolveTag = (id) => tagMap.get(id) || tagsByIds([id])[0];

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
      if (!includesTerm(text, phrase)) continue;
      push({
        kind: "constraint-quote",
        constraintId: rule.constraintId,
        personaId: rule.targetId || "",
        quote: phrase,
        reason: `触发约束：${rule.statement}`,
        severity: rule.strength === "hard" ? "blocker" : "warning",
        suggestion: "回到人设/约束确认这是否是本章破例；如破例请登记例外，不要静默放过。",
      });
    }
  }

  for (const card of cards) {
    for (const word of card.speech?.tabooWords || []) {
      if (!includesTerm(text, word, 1)) continue;
      push({
        kind: "taboo-word",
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
      if (!hasUnnegatedOccurrence(text, term)) continue;
      const beforeReveal = Number.isFinite(Number(input.chapter)) && Number.isFinite(reveal) && Number(input.chapter) < reveal;
      push({
        kind: "knowledge-leak",
        constraintId: "",
        personaId: card.personaId,
        quote: term,
        reason: `${card.name} 目前不知道「${term}」，草稿里出现了这个信息。`,
        severity: beforeReveal ? "blocker" : "warning",
        suggestion: beforeReveal
          ? `第 ${reveal} 章前不能揭示；改成不知道/误解，或把揭示章调整后再写。`
          : "确认这是揭示章；若仍是早期章节，请改成不知道/误解。",
      });
    }
  }

  for (const card of cards) {
    const selected = (card.tags || []).map(resolveTag).filter(Boolean);
    for (const tag of selected) {
      for (const otherId of tag.incompatible || []) {
        if (!(card.tags || []).includes(otherId)) continue;
        const other = resolveTag(otherId);
        if (!other) continue;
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
