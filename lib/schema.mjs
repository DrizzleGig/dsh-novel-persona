import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";
import { safeTitle } from "./core/text.mjs";

export const SCHEMA_VERSION = 1;

export const ROLES = Object.freeze([
  "protagonist",
  "deuteragonist",
  "supporting",
  "antagonist",
  "ally",
  "mentor",
  "functional",
  "ensemble",
  "custom",
]);

export const ROLE_LABELS = Object.freeze({
  protagonist: "主角",
  deuteragonist: "第二主角",
  supporting: "配角",
  antagonist: "反派",
  ally: "核心盟友",
  mentor: "导师",
  functional: "功能型",
  ensemble: "群像轮换",
  custom: "自定义",
});

export const TAG_DIMENSIONS = Object.freeze([
  "temperament",
  "moral",
  "motivation",
  "action",
  "social",
  "emotion",
  "stress",
  "flaw",
  "speech",
  "arc",
  "archetype",
]);

export const DIMENSION_LABELS = Object.freeze({
  temperament: "气质底色",
  moral: "道德坐标",
  motivation: "核心驱动",
  action: "行为风格",
  social: "社交姿态",
  emotion: "情感依恋",
  stress: "压力反应",
  flaw: "缺陷破绽",
  speech: "说话方式",
  arc: "成长弧光",
  archetype: "主角原型",
});

export const CONSTRAINT_SCOPES = Object.freeze(["book", "character", "relationship", "scene"]);
export const CONSTRAINT_KINDS = Object.freeze([
  "taboo",
  "value",
  "speech",
  "motive",
  "knowledge",
  "behavior",
  "relationship",
  "custom",
]);
export const STRENGTHS = Object.freeze(["hard", "strong", "soft"]);

export const CONSTRAINT_KIND_LABELS = Object.freeze({
  taboo: "禁区",
  value: "价值底线",
  speech: "说话禁忌",
  motive: "核心动机",
  knowledge: "知识边界",
  behavior: "行为规则",
  relationship: "关系规则",
  custom: "自定义",
});

/**
 * @param {{ title?: string; genre?: string; synopsis?: string }} input
 */
export function newProject(input = {}) {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    projectId: newId("p"),
    title: safeTitle(input.title || "未命名作品"),
    genre: String(input.genre || "").trim().slice(0, 80),
    synopsis: String(input.synopsis || "").trim().slice(0, 2000),
    status: "active",
    revision: 1,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * @param {{ projectId: string; name?: string; role?: string }} input
 */
export function newCard(input) {
  const now = new Date().toISOString();
  const role = ROLES.includes(input.role) ? input.role : "supporting";
  return normalizeCard({
    schemaVersion: SCHEMA_VERSION,
    personaId: newId("c"),
    projectId: input.projectId,
    name: String(input.name || "").trim().slice(0, 80) || "未命名人物",
    aliases: [],
    role,
    roleHistory: [{ role, fromChapter: 1, reason: "创建" }],
    status: "draft",
    summary: "",
    appearance: "",
    background: "",
    tags: [],
    tagIntensity: {},
    traits: [],
    values: [],
    motives: [],
    flaws: [],
    speech: {},
    behavior: [],
    knowledge: { knows: [], doesNotKnow: [], revealAtChapter: null },
    relations: [],
    arc: {},
    evidenceIds: [],
    revision: 1,
    createdAt: now,
    updatedAt: now,
  });
}

/**
 * Fill defaults without dropping author fields.
 * @param {any} raw
 */
export function normalizeCard(raw) {
  const card = raw && typeof raw === "object" ? { ...raw } : {};
  card.schemaVersion = SCHEMA_VERSION;
  if (!card.personaId) fail("bad-args", "人物缺 personaId。");
  if (!card.projectId) fail("bad-args", "人物缺 projectId。");
  card.name = String(card.name || "").trim().slice(0, 80) || "未命名人物";
  card.aliases = Array.isArray(card.aliases) ? card.aliases.map((v) => String(v).trim()).filter(Boolean).slice(0, 30) : [];
  card.role = ROLES.includes(card.role) ? card.role : "supporting";
  card.roleHistory = Array.isArray(card.roleHistory) ? card.roleHistory : [];
  card.status = ["draft", "confirmed", "locked"].includes(card.status) ? card.status : "draft";
  card.summary = String(card.summary || "").slice(0, 1200);
  card.appearance = String(card.appearance || "").slice(0, 2000);
  card.background = String(card.background || "").slice(0, 4000);
  card.tags = Array.isArray(card.tags) ? [...new Set(card.tags.map(String))].slice(0, 60) : [];
  const rawIntensity = card.tagIntensity && typeof card.tagIntensity === "object" ? card.tagIntensity : {};
  card.tagIntensity = {};
  for (const tagId of card.tags) {
    const value = Math.round(Number(rawIntensity[tagId]));
    card.tagIntensity[tagId] = Number.isFinite(value) ? Math.min(5, Math.max(1, value)) : 3;
  }
  card.traits = normalizeFields(card.traits, "t", 80);
  card.values = normalizeFields(card.values, "v", 80);
  card.motives = normalizeFields(card.motives, "m", 80).map((item) => ({
    ...item,
    kind: ["core", "short", "long", "fear"].includes(item.kind) ? item.kind : "core",
  }));
  card.flaws = normalizeFields(card.flaws, "f", 80).map((item) => ({
    ...item,
    kind: ["fatal", "daily", "stress"].includes(item.kind) ? item.kind : "fatal",
  }));
  card.speech = normalizeSpeech(card.speech);
  card.behavior = Array.isArray(card.behavior) ? card.behavior.slice(0, 100).map((item, index) => ({
    id: String(item?.id || `b_${index + 1}`),
    when: String(item?.when || "").slice(0, 400),
    does: String(item?.does || "").slice(0, 400),
    antiPattern: String(item?.antiPattern || "").slice(0, 400),
    strength: STRENGTHS.includes(item?.strength) ? item.strength : "strong",
    evidenceIds: Array.isArray(item?.evidenceIds) ? item.evidenceIds.map(String) : [],
  })).filter((item) => item.when && item.does) : [];
  card.knowledge = {
    knows: stringList(card.knowledge?.knows, 100),
    doesNotKnow: stringList(card.knowledge?.doesNotKnow, 100),
    revealAtChapter: chapterNumber(card.knowledge?.revealAtChapter),
  };
  card.relations = Array.isArray(card.relations) ? card.relations.slice(0, 100).map((item) => ({
    relationId: item?.relationId ? String(item.relationId) : newId("rel"),
    targetId: item?.targetId ? String(item.targetId) : "",
    targetName: String(item?.targetName || "").slice(0, 80),
    address: String(item?.address || "").slice(0, 80),
    attitude: String(item?.attitude || "").slice(0, 400),
    boundary: String(item?.boundary || "").slice(0, 400),
    secret: String(item?.secret || "").slice(0, 400),
  })).filter((item) => item.targetName) : [];
  card.arc = {
    from: String(card.arc?.from || "").slice(0, 200),
    to: String(card.arc?.to || "").slice(0, 200),
    turningChapter: numberOrNull(card.arc?.turningChapter),
    invariant: String(card.arc?.invariant || "").slice(0, 400),
  };
  card.evidenceIds = stringList(card.evidenceIds, 500);
  card.revision = Math.max(1, Number(card.revision) || 1);
  card.createdAt = card.createdAt || new Date().toISOString();
  card.updatedAt = new Date().toISOString();
  return card;
}

/**
 * @param {any} card
 */
export function touchCard(card) {
  card.revision = Math.max(1, Number(card.revision) || 1) + 1;
  card.updatedAt = new Date().toISOString();
  return card;
}

/**
 * @param {{ projectId: string; scope?: string; targetId?: string; kind?: string; statement: string; strength?: string; level?: number; priority?: number }} input
 */
export function newConstraint(input) {
  const scope = input.scope ?? (input.targetId ? "character" : "book");
  const kind = CONSTRAINT_KINDS.includes(input.kind) ? input.kind : "taboo";
  const strength = STRENGTHS.includes(input.strength) ? input.strength : "hard";
  return normalizeConstraint({
    schemaVersion: SCHEMA_VERSION,
    constraintId: newId("k"),
    projectId: input.projectId,
    scope,
    targetId: input.targetId ? String(input.targetId) : "",
    kind,
    statement: String(input.statement || "").trim(),
    rationale: String(input.rationale || "").slice(0, 1000),
    level: input.level || levelFor(scope, strength),
    strength,
    priority: input.priority ?? priorityFor(strength),
    enforcement: ["brief", "check", "both"].includes(input.enforcement) ? input.enforcement : "both",
    exceptions: [],
    fromChapter: input.fromChapter ?? null,
    toChapter: input.toChapter ?? null,
    status: "active",
    evidenceIds: [],
    revision: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * @param {any} raw
 */
export function normalizeConstraint(raw) {
  const value = raw && typeof raw === "object" ? { ...raw } : {};
  if (!value.constraintId) fail("bad-args", "约束缺 constraintId。");
  if (!value.projectId) fail("bad-args", "约束缺 projectId。");
  value.schemaVersion = SCHEMA_VERSION;
  value.scope ??= value.targetId ? "character" : "book";
  if (!CONSTRAINT_SCOPES.includes(value.scope)) fail("bad-args", "约束作用域无效。");
  value.kind = CONSTRAINT_KINDS.includes(value.kind) ? value.kind : "custom";
  value.strength = STRENGTHS.includes(value.strength) ? value.strength : "hard";
  value.statement = String(value.statement || "").trim();
  if (!value.statement) fail("bad-args", "约束内容不能为空。");
  if (value.statement.length > 1200) fail("bad-args", `约束最长 1200 字，当前 ${value.statement.length} 字，请缩短或拆分后保存。`);
  value.fromChapter = chapterNumber(value.fromChapter);
  value.toChapter = chapterNumber(value.toChapter);
  if (value.fromChapter && value.toChapter && value.fromChapter > value.toChapter) fail("bad-args", "结束章不能早于起始章。");
  value.level = Math.min(5, Math.max(1, Number(value.level) || levelFor(value.scope, value.strength)));
  value.priority = value.priority === null || value.priority === undefined
    ? priorityFor(value.strength)
    : Math.min(100, Math.max(0, Number(value.priority) || 0));
  value.enforcement = ["brief", "check", "both"].includes(value.enforcement) ? value.enforcement : "both";
  value.exceptions = Array.isArray(value.exceptions) ? value.exceptions.slice(0, 50) : [];
  value.status = ["active", "paused", "archived"].includes(value.status) ? value.status : "active";
  value.evidenceIds = stringList(value.evidenceIds, 200);
  value.revision = Math.max(1, Number(value.revision) || 1);
  value.createdAt = value.createdAt || new Date().toISOString();
  value.updatedAt = new Date().toISOString();
  return value;
}

export function levelFor(scope, strength) {
  if (scope === "book") return 1;
  if (scope === "character" && strength === "hard") return 2;
  if (scope === "relationship") return 3;
  if (strength === "strong") return 4;
  return 5;
}

export function priorityFor(strength) {
  return strength === "hard" ? 100 : strength === "strong" ? 60 : 20;
}

export function chapterNumber(value) {
  if (value == null || (typeof value === "string" && !value.trim())) return null;
  const n = Number(value);
  if (!["string", "number"].includes(typeof value) || !Number.isSafeInteger(n) || n < 1) {
    fail("bad-args", "章号必须是正整数，未指定时请留空。");
  }
  return n;
}

/** @param {any[]} list @param {string} prefix @param {number} max */
function normalizeFields(list, prefix, max) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, max).map((item, index) => ({
    id: String(item?.id || `${prefix}_${index + 1}`),
    text: String(item?.text || "").trim().slice(0, 800),
    strength: STRENGTHS.includes(item?.strength) ? item.strength : "strong",
    evidenceIds: stringList(item?.evidenceIds, 100),
    locked: Boolean(item?.locked),
    ...(item?.kind ? { kind: String(item.kind) } : {}),
  })).filter((item) => item.text);
}

/** @param {any} speech */
function normalizeSpeech(speech) {
  const value = speech && typeof speech === "object" ? speech : {};
  return {
    register: String(value.register || "").slice(0, 200),
    sentenceLength: String(value.sentenceLength || "").slice(0, 120),
    addressForms: String(value.addressForms || "").slice(0, 400),
    verbalTics: stringList(value.verbalTics, 30),
    tabooWords: stringList(value.tabooWords, 30),
    silence: String(value.silence || "").slice(0, 400),
    samples: Array.isArray(value.samples) ? value.samples.slice(0, 20).map((item) => ({
      text: String(item?.text || "").slice(0, 300),
      evidenceId: String(item?.evidenceId || ""),
    })).filter((item) => item.text) : [],
  };
}

/** @param {unknown} value @param {number} max */
function stringList(value, max) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || "").trim()).filter(Boolean).slice(0, max);
}

/** @param {unknown} value */
function numberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
