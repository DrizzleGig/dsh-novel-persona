import { createHash } from "node:crypto";
import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";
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
  const cards = (input.cards || []).filter((card) => includeDraft || card.status === "confirmed" || card.status === "locked");
  const constraints = (input.constraints || []).filter((item) => item.status === "active");
  const craft = (input.craft || []).filter((item) => item.status === "confirmed");
  const relations = (input.relations || []).filter((item) => item.status !== "archived");
  const revisions = [
    Number(project.revision) || 1,
    ...cards.map((card) => Number(card.revision) || 1),
    ...constraints.map((item) => Number(item.revision) || 1),
  ];
  const snapshot = {
    schemaVersion: 1,
    snapshotId: newId("s"),
    projectId: project.projectId,
    projectTitle: project.title,
    personaRevision: Math.max(...revisions),
    personaVersion: PACKAGE_VERSION,
    createdAt: new Date().toISOString(),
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
  const before = new Map((a?.cards || []).map((card) => [card.personaId, card]));
  const after = new Map((b?.cards || []).map((card) => [card.personaId, card]));
  const added = [...after.keys()].filter((id) => !before.has(id));
  const removed = [...before.keys()].filter((id) => !after.has(id));
  const changed = [...after.keys()].filter((id) => {
    if (!before.has(id)) return false;
    return stableStringify(before.get(id)) !== stableStringify(after.get(id));
  });
  return { added, removed, changed };
}
