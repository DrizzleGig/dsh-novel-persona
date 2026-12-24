import { createHash } from "node:crypto";
import { fail } from "./core/errors.mjs";
import { PACKAGE_VERSION } from "./version.mjs";

/**
 * @param {any} value
 * @returns {string}
 */
export function stableStringify(value) {
  return JSON.stringify(sortValue(value));
}

function sortValue(value) {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = sortValue(value[key]);
    return out;
  }
  return value;
}

/** @param {any} snapshot */
export function snapshotHash(snapshot) {
  const copy = { ...snapshot };
  delete copy.hash;
  return createHash("sha256").update(stableStringify(copy)).digest("hex");
}

/**
 * @param {{ project: any; cards?: any[]; constraints?: any[]; craft?: any[]; relations?: any[]; includeDraft?: boolean }} input
 */
export function createSnapshot(input) {
  const project = input.project;
  if (!project?.projectId) fail("bad-args", "生成快照需要 project。");
  const includeDraft = input.includeDraft === true;
  const cards = (input.cards || []).filter((card) => includeDraft || card.status === "confirmed" || card.status === "locked")
    .map(({ chapterLog, ...card }) => {
      if (!card.knowledge?.timeline?.length) return card;
      const timeline = card.knowledge.timeline.map(({ evidence, ...fact }) => fact);
      return { ...card, knowledge: { ...card.knowledge, timeline } };
    });
  const targets = new Set(cards.map(card => card.personaId));
  const constraints = (input.constraints || []).filter(item => item.status === "active" &&
    (item.scope === "book" || targets.has(item.targetId) || (!item.scope && !item.targetId)));
  const craft = (input.craft || []).filter((item) => item.status === "confirmed");
  const relations = (input.relations || []).filter(item => item.status !== "archived" && targets.has(item.fromPersonaId));
  const payload = {
    project: {
      projectId: project.projectId,
      title: project.title,
      genre: project.genre || "",
      synopsis: project.synopsis || "",
    },
    cards,
    constraints,
    relationships: relations,
    craft,
  };
  // kit 0.7.x compares only numeric personaRevision. Use a stable 52-bit
  // content identifier, including project identity but not export metadata.
  const digest = createHash("sha256").update(stableStringify(payload)).digest("hex");
  const snapshot = {
    schemaVersion: 1,
    snapshotId: `s_${createHash("sha256").update(PACKAGE_VERSION + ":" + digest).digest("hex").slice(0, 32)}`,
    projectId: project.projectId,
    projectTitle: project.title,
    personaRevision: Number.parseInt(digest.slice(0, 13), 16) || 1,
    personaVersion: PACKAGE_VERSION,
    createdAt: new Date().toISOString(),
    ...payload,
  };
  snapshot.hash = snapshotHash(snapshot);
  return snapshot;
}

/** @param {any} snapshot */
export function verifySnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") fail("snapshot-invalid", "快照不是对象。");
  if (snapshot.schemaVersion !== 1) fail("snapshot-invalid", `不支持的快照版本：${snapshot.schemaVersion}`);
  if (!snapshot.hash) fail("snapshot-invalid", "快照缺少 hash。");
  const expected = snapshotHash(snapshot);
  if (expected !== snapshot.hash) fail("snapshot-invalid", "快照 hash 不匹配（文件被修改或损坏）。", { expected, actual: snapshot.hash });
  return true;
}

/**
 * @param {any} a
 * @param {any} b
 */
export function diffSnapshots(a, b) {
  return {
    ...compareRows(a.cards, b.cards, "personaId"),
    constraints: compareRows(a.constraints, b.constraints, "constraintId"),
    craft: compareRows(a.craft, b.craft, "patternId"),
    relationships: compareRows(a.relationships, b.relationships, "relationId"),
    projectChanged: stableStringify(a.project) !== stableStringify(b.project),
  };
}

function compareRows(left = [], right = [], key) {
  const before = new Map(left.map(row => [row[key], row]));
  const after = new Map(right.map(row => [row[key], row]));
  const added = [...after.keys()].filter((id) => !before.has(id));
  const removed = [...before.keys()].filter((id) => !after.has(id));
  const changed = [...after.keys()].filter((id) => {
    if (!before.has(id)) return false;
    return stableStringify(before.get(id)) !== stableStringify(after.get(id));
  });
  return { added, removed, changed };
}

export function snapshotWarnings(input, snapshot) {
  const warnings = [];
  const excluded = input.cards.length - snapshot.cards.length;
  const orphans = input.constraints.filter(r => r.status === "active" && !snapshot.constraints.includes(r));
  const check = snapshot.constraints.filter(r => r.enforcement === "check");
  const ranged = snapshot.constraints.filter(r => r.fromChapter || r.toChapter);
  if (excluded) warnings.push(`排除 ${excluded} 张草稿人物卡。`);
  if (orphans.length) warnings.push(`排除目标未导出的规则 ${orphans.length} 条，请检查草稿或重新指定角色。`);
  if (check.length) warnings.push(`仅供检查的 ${check.length} 条规则可能被 kit 当作写前提示。`);
  if (ranged.length) warnings.push(`kit 可能不保留 ${ranged.length} 条规则的章节范围。`);
  for (const card of snapshot.cards) {
    const relevant = snapshot.constraints.filter(r => r.scope === "book" || r.targetId === card.personaId);
    if (relevant.length > 20) warnings.push(`${card.name} 有 ${relevant.length} 条规则，kit 0.7.4–0.7.6 只映射前 20 条。`);
  }
  if (snapshot.cards.some(c => c.tags?.length)) warnings.push("标签仅随卡导出 ID 和强度，未附标签定义。");
  if (snapshot.cards.some(c => c.knowledge?.timeline?.length)) warnings.push("知识时间线不含引文。旧版 kit 可能忽略分项章号，请核对人物的知情范围。");
  if (snapshot.cards.length) warnings.push("kit 0.7.4–0.7.6 导入变化的快照可能重置旧人物确认状态，请备份并核对。");
  return warnings;
}
