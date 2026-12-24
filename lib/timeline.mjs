import { fail } from "./core/errors.mjs";

// A planned reveal is a reminder. Only an explicit confirmation grants knowledge.
export function chapterNumber(value) {
  if (value == null || (typeof value === "string" && !value.trim())) return null;
  const n = Number(value);
  if (!["string", "number"].includes(typeof value) || !Number.isSafeInteger(n) || n < 1) {
    fail("bad-args", "章号必须是正整数，未指定时请留空。");
  }
  return n;
}

export function normalizeTimeline(rows = []) {
  if (!Array.isArray(rows) || rows.length > 100) fail("bad-args", "每个人物最多记录 100 条知识时间线。");
  const terms = new Set();
  return rows.map(row => {
    const term = typeof row?.term === "string" ? row.term.trim() : "";
    if (!term || term.length > 100 || terms.has(term.toLowerCase())) {
      fail("bad-args", "知识事项不能为空、重复或超过 100 字。");
    }
    terms.add(term.toLowerCase());
    const evidence = row.evidence ?? "";
    if (typeof evidence !== "string" || evidence.length > 160) fail("bad-args", "知情证据限 160 字。");
    return { term, readerChapter: chapterNumber(row.readerChapter), plannedChapter: chapterNumber(row.plannedChapter),
      knownChapter: chapterNumber(row.knownChapter), evidence: evidence.trim() };
  });
}

export function knowledgeFacts(knowledge = {}) {
  const byTerm = new Map();
  for (const term of knowledge.doesNotKnow || []) {
    byTerm.set(term.toLowerCase(), { term, plannedChapter: knowledge.revealAtChapter || null });
  }
  for (const row of knowledge.timeline || []) byTerm.set(row.term.toLowerCase(), row);
  return [...byTerm.values()];
}

export function knowledgeState(fact, chapter) {
  if (chapter == null) return "unspecified";
  if (fact.knownChapter) return chapter >= fact.knownChapter ? "known" : "hidden";
  if (fact.plannedChapter) return chapter >= fact.plannedChapter ? "verify" : "hidden";
  return "unscheduled";
}

// Strip future evidence from model-facing views, including the JSON brief.
export function atChapter(card, chapter) {
  const original = card.knowledge || {};
  const facts = knowledgeFacts(original);
  const overrides = new Set(facts.map(f => f.term.toLowerCase()));
  const knowledge = {
    knows: (original.knows || []).filter(term => !overrides.has(term.toLowerCase())),
    revealAtChapter: original.revealAtChapter ?? null,
    doesNotKnow: [], verifyAfterReveal: [], timeline: [],
  };
  for (const fact of facts) {
    const state = knowledgeState(fact, chapter);
    if (state === "known") knowledge.knows.push(fact.term);
    else if (state === "verify") knowledge.verifyAfterReveal.push(fact.term);
    else knowledge.doesNotKnow.push(fact.term);
    knowledge.timeline.push({ term: fact.term, state,
      readerKnows: chapter != null && !!fact.readerChapter && chapter >= fact.readerChapter });
  }
  // Preserve the old relationship in briefs for chapters preceding an accepted change.
  let relations = card.relations || [];
  if (chapter != null && card.chapterLog?.length) {
    relations = relations.map(row => ({ ...row }));
    for (const change of [...card.chapterLog].reverse()) {
      if (change.chapter <= chapter || change.kind === "knowledge") continue;
      const row = relations.find(r => r.relationId === change.relationId);
      if (!row) continue;
      row[change.kind] = change.before;
      if (change.createdRelation && !row.address && !row.attitude && !row.secret && !row.boundary) {
        relations = relations.filter(r => r !== row);
      }
    }
  }
  return { ...card, knowledge, relations };
}
