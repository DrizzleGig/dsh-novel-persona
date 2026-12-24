import { CONSTRAINT_SCOPES, STRENGTHS } from "./schema.mjs";
import { normalizeTimeline } from "./timeline.mjs";

const record = value => value != null && typeof value === "object" && !Array.isArray(value);
const text = value => typeof value === "string" && !!value.trim();
const revision = value => Number.isSafeInteger(value) && value > 0;
const optionalList = (value, valid = text) => value === undefined || (Array.isArray(value) && value.every(valid));
function validTimeline(rows) {
  if (rows === undefined) return true;
  try { normalizeTimeline(rows); return true; } catch { return false; }
}
const chapter = value => value == null || value === "" ||
  (["number", "string"].includes(typeof value) && revision(Number(value)));

export function validWork(value, id) {
  return record(value) && value.schemaVersion === 1 && value.workId === id && text(value.hash) &&
    text(value.title) && ["project", "reference"].includes(value.kind) && optionalList(value.candidates, record);
}

// Check the bytes that were read. Normalizing here could turn damaged data
// into plausible defaults and allow a subsequent edit to overwrite it.
export function validProject(value, id) {
  return record(value) && value.schemaVersion === 1 && value.projectId === id && text(value.title) && revision(value.revision);
}

export function validTags(tags, projectId = "") {
  if (!Array.isArray(tags)) return false;
  const seen = new Set();
  for (const tag of tags) {
    if (!record(tag) || !text(tag.id) || !text(tag.label) || seen.has(tag.id) ||
        (tag.projectId && tag.projectId !== projectId) ||
        !["aliases", "markers", "craft", "incompatible", "pitfalls", "synergies", "archetypes"].every(k => optionalList(tag[k]))) return false;
    seen.add(tag.id);
  }
  return true;
}

export function validEntity(row, projectId, group, id) {
  if (!record(row) || row.schemaVersion !== 1 || row.projectId !== projectId) return false;
  switch (group) {
    case "cards":
      return row.personaId === id && text(row.name) && revision(row.revision) &&
        ["draft", "confirmed", "locked"].includes(row.status) &&
        optionalList(row.tags) && optionalList(row.aliases) && optionalList(row.relations, record) &&
        optionalList(row.behavior, record) && (!row.speech || record(row.speech)) &&
        optionalList(row.speech?.tabooWords) && optionalList(row.speech?.samples, record) &&
        (!row.knowledge || record(row.knowledge)) && optionalList(row.knowledge?.doesNotKnow) &&
        chapter(row.knowledge?.revealAtChapter) &&
        optionalList(row.knowledge?.knows) && validTimeline(row.knowledge?.timeline) &&
        optionalList(row.chapterLog, change => record(change) && text(change.id) && revision(change.chapter) &&
          revision(change.revision) && ["knowledge", "address", "attitude"].includes(change.kind) &&
          typeof change.before === "string" && text(change.after) && text(change.evidence));
    case "constraints":
      return row.constraintId === id && text(row.statement) && revision(row.revision) &&
        ["active", "paused", "archived"].includes(row.status) && CONSTRAINT_SCOPES.includes(row.scope) &&
        (row.scope !== "book" || !row.targetId) && STRENGTHS.includes(row.strength) &&
        (row.enforcement === undefined || ["brief", "check", "both"].includes(row.enforcement)) &&
        chapter(row.fromChapter) && chapter(row.toChapter) &&
        (!row.fromChapter || !row.toChapter || Number(row.fromChapter) <= Number(row.toChapter));
    case "craft":
      return row.patternId === id && text(row.when) && text(row.does) &&
        ["candidate", "confirmed", "rejected"].includes(row.status) &&
        (row.revision === undefined || revision(row.revision)) &&
        optionalList(row.traitTags) && optionalList(row.evidence, e => record(e) && text(e.quote) && text(e.url || e.sourceId));
    case "relations":
      return row.relationId === id && text(row.fromPersonaId);
    default:
      return false;
  }
}
