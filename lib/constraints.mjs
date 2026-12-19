import { fail } from "./core/errors.mjs";
import { normalizeConstraint } from "./schema.mjs";
import { tagsByIds } from "./tags.mjs";
import { normalizeForMatch } from "./core/text.mjs";

export const LEVEL_LABELS = Object.freeze({
  1: "本书铁律",
  2: "角色底线",
  3: "关系/知识边界",
  4: "强倾向",
  5: "文风偏好",
});

// Select the scope before deciding how many biographies fit in the brief.
export function selectCast(cards, cast, includeDraft = false) {
  const eligible = cards.filter(c => includeDraft || c.status !== "draft" || c.role === "protagonist");
  if (cast != null && !Array.isArray(cast)) fail("bad-args", "出场人物请传入人物 ID 或姓名数组。");
  if (!cast?.length) return eligible;
  const selected = new Set();
  for (const key of cast) {
    const byId = eligible.find(c => c.personaId === key);
    const matches = byId ? [byId] : eligible.filter(c => c.name === key || c.aliases?.includes(key));
    if (matches.length !== 1) {
      fail("bad-args", matches.length ? `「${key}」有多个匹配，请用人物 ID 指定。` : `未找到可用人物「${key}」，请核对项目或草稿状态。`);
    }
    selected.add(matches[0]);
  }
  return [...selected];
}

/**
 * Layer is the primary order; priority only breaks ties inside one layer.
 * @param {any[]} constraints
 */
export function sortConstraints(constraints) {
  return [...(constraints || [])].sort((a, b) => {
    const byLevel = (Number(a.level) || 5) - (Number(b.level) || 5);
    if (byLevel) return byLevel;
    const byPriority = (Number(b.priority) || 0) - (Number(a.priority) || 0);
    if (byPriority) return byPriority;
    return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
  });
}

/** @param {any} constraint @param {number} [chapter] */
export function isActive(constraint, chapter) {
  if (!constraint || constraint.status !== "active") return false;
  const ch = chapter == null || chapter === "" ? NaN : Number(chapter);
  if (Number.isFinite(ch)) {
    const from = constraint.fromChapter;
    const to = constraint.toChapter;
    if (from && ch < Number(from)) return false;
    if (to && ch > Number(to)) return false;
  }
  return true;
}

/**
 * @param {any[]} constraints
 * @param {{ chapter?: number; targetIds?: string[] }} [options]
 */
export function activeConstraints(constraints, options = {}) {
  const targets = Array.isArray(options.targetIds) ? new Set(options.targetIds) : null;
  return sortConstraints(constraints).filter((constraint) => {
    if (!isActive(constraint, options.chapter)) return false;
    if (targets && constraint.scope !== "book") {
      if (!constraint.targetId || !targets.has(constraint.targetId)) return false;
    }
    return true;
  });
}

/**
 * Validate and attach a revision guard.
 * @param {any} raw
 * @param {{ expectedRevision?: number; current?: any }} [options]
 */
export function prepareConstraint(raw, options = {}) {
  const next = normalizeConstraint(raw);
  const current = options.current;
  if (current) {
    if (options.expectedRevision !== undefined && Number(current.revision) !== Number(options.expectedRevision)) {
      fail("conflict-revision", `约束已被修改（当前 revision ${current.revision}），请刷新后再保存。`, {
        currentRevision: current.revision,
        expectedRevision: options.expectedRevision,
      });
    }
    next.revision = Math.max(1, Number(current.revision) || 1) + 1;
    next.createdAt = current.createdAt || next.createdAt;
  } else {
    next.revision = 1;
  }
  return next;
}

// One conflict per unordered pair, even when both tags declare it.
export function incompatiblePairs(ids = [], tags = []) {
  const selected = new Map(tagsByIds(ids).map(tag => [tag.id, tag]));
  for (const tag of tags) if (ids.includes(tag.id)) selected.set(tag.id, tag);
  const seen = new Set();
  const pairs = [];
  for (const tag of selected.values()) {
    for (const id of tag.incompatible || []) {
      if (id === tag.id || !selected.has(id)) continue;
      const key = [tag.id, id].sort().join(":");
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push([tag, selected.get(id)]);
    }
  }
  return pairs;
}

/**
 * Deterministic conflict candidates. LLM may add more later; these never
 * auto-resolve or silently drop a rule.
 * @param {{ cards?: any[]; constraints?: any[] }} input
 */
export function detectConflicts(input = {}) {
  const cards = Array.isArray(input.cards) ? input.cards : [];
  const constraints = Array.isArray(input.constraints) ? input.constraints : [];
  const conflicts = [];

  for (const card of cards) {
    for (const [tag, other] of incompatiblePairs(card.tags, input.tags)) {
      conflicts.push({
        conflictId: `tag:${card.personaId}:${tag.id}:${other.id}`,
        kind: "tag-incompatible",
        personaId: card.personaId,
        personaName: card.name,
        label: "标签不兼容",
        a: { id: tag.id, text: tag.label },
        b: { id: other.id, text: other.label },
        reason: `「${tag.label}」与「${other.label}」在标签库里互斥；要么改标签，要么写清为什么能并存。`,
        resolution: null,
      });
    }

    const unknown = (card.knowledge?.doesNotKnow || []).filter(Boolean);
    const samples = (card.speech?.samples || []).map((sample) => sample.text).filter(Boolean);
    for (const term of unknown) {
      if (term.length < 2) continue;
      for (const sample of samples) {
        if (normalizeForMatch(sample).includes(normalizeForMatch(term))) {
          conflicts.push({
            conflictId: `knowledge:${card.personaId}:${term}`,
            kind: "knowledge-leak",
            personaId: card.personaId,
            personaName: card.name,
            label: "知识边界",
            a: { id: "knowledge", text: `不知道：${term}` },
            b: { id: "sample", text: sample.slice(0, 80) },
            reason: "人物说到了自己“不知道”的事；可能是剧透/口误，也可能是边界写错。",
            resolution: null,
          });
          break;
        }
      }
    }
  }

  const active = constraints.filter((constraint) => constraint.status === "active");
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (a.scope !== b.scope || a.targetId !== b.targetId || a.kind !== b.kind) continue;
      if (a.level !== b.level) continue;
      if ((a.toChapter && +a.toChapter < +b.fromChapter) || (b.toChapter && +b.toChapter < +a.fromChapter)) continue;
      const contradiction = statementsContradict(a.statement, b.statement);
      if (!contradiction) continue;
      conflicts.push({
        conflictId: `rule:${[a.constraintId, b.constraintId].sort().join(":")}`,
        kind: "rule-contradiction",
        personaId: a.targetId || b.targetId || "",
        label: "同层规则冲突",
        a: { id: a.constraintId, text: a.statement },
        b: { id: b.constraintId, text: b.statement },
        reason: "同一作用域、同一类型、同一层级的两条规则互相否定；需要作者裁决。",
        resolution: null,
      });
    }
  }

  return dedupeConflicts(conflicts);
}

/**
 * Very conservative contradiction heuristic: only same-scope/kind/level
 * statements that share a core phrase but disagree on negation.
 * @param {string} a
 * @param {string} b
 */
export function statementsContradict(a, b) {
  const na = normalizeForMatch(a);
  const nb = normalizeForMatch(b);
  if (!na || !nb) return false;
  const negA = hasNegation(na);
  const negB = hasNegation(nb);
  if (negA === negB) return false;
  const coreA = stripNegation(na);
  const coreB = stripNegation(nb);
  if (coreA.length < 3 || coreB.length < 3) return false;
  return coreA.includes(coreB) || coreB.includes(coreA);
}

function hasNegation(text) {
  return /(^|[，。；,.;\s])(不|不会|绝不|禁止|不得|不能|没有|别)/.test(text) || text.includes("绝不");
}

function stripNegation(text) {
  return text
    .replace(/绝不|不会|不能|不得|禁止|没有|不要|不许|不准|不|别/g, "")
    .replace(/^(可以|能够|允许|会|能|要|必须)/, "")
    .replace(/[，。；,.;:：!?！？\s]/g, "")
    .trim();
}

function dedupeConflicts(conflicts) {
  const seen = new Set();
  return conflicts.filter((conflict) => {
    if (seen.has(conflict.conflictId)) return false;
    seen.add(conflict.conflictId);
    return true;
  });
}

/**
 * Resolve a conflict for display only; never mutates source files.
 * @param {any[]} conflicts
 * @param {string} conflictId
 * @param {"a" | "b" | "both" | "ignore"} choice
 */
export function resolveConflict(conflicts, conflictId, choice) {
  const conflict = conflicts.find((item) => item.conflictId === conflictId);
  if (!conflict) fail("not-found", `冲突不存在：${conflictId}`);
  if (!["a", "b", "both", "ignore"].includes(choice)) fail("bad-args", "choice 必须是 a/b/both/ignore。");
  conflict.resolution = { choice, at: new Date().toISOString() };
  return conflict;
}

/**
 * @param {any[]} constraints
 * @param {{ chapter?: number; targetIds?: string[]; kind?: string }} [options]
 */
export function constraintsForBrief(constraints, options = {}) {
  return activeConstraints(constraints, options).filter((constraint) => {
    if (options.kind && constraint.kind !== options.kind) return false;
    return constraint.enforcement !== "check";
  });
}
