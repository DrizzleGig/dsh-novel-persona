import test from "node:test";
import assert from "node:assert/strict";
import { buildBrief } from "../lib/brief.mjs";
import { activeConstraints, detectConflicts, isActive, statementsContradict, sortConstraints } from "../lib/constraints.mjs";
import { newCard, newConstraint, newProject } from "../lib/schema.mjs";

const project = newProject({ title: "山月记" });
const card = newCard({ projectId: project.projectId, name: "沈砚", role: "protagonist" });
card.status = "confirmed";
card.tags = ["temperament.01", "flaw.08"];
card.summary = "表面温和，实则极护短。";
card.speech = { register: "短句", tabooWords: ["哥"] };
card.knowledge = { doesNotKnow: ["自己的身世"], knows: [], revealAtChapter: null };

function rule(statement, patch = {}) {
  return newConstraint({ projectId: project.projectId, statement, ...patch });
}

test("layer is the primary order", () => {
  const soft = rule("多用短句", { scope: "book", strength: "soft", level: 5, priority: 100 });
  const book = rule("不杀无辜", { scope: "book", strength: "hard", level: 1, priority: 1 });
  const character = rule("不解释恐惧", { scope: "character", targetId: card.personaId, strength: "hard", level: 2, priority: 100 });
  const sorted = sortConstraints([soft, character, book]);
  assert.equal(sorted[0].statement, "不杀无辜");
  assert.equal(sorted[1].statement, "不解释恐惧");
  assert.equal(sorted[2].statement, "多用短句");
});

test("brief renders card relations", () => {
  const withRelation = { ...card, relations: [{ targetName: "阿沅", address: "阿沅", attitude: "护短", boundary: "不拿她做筹码", secret: "其实怕她离开" }] };
  const result = buildBrief({ project, cards: [withRelation], constraints: [], craft: [], relations: [] });
  assert.match(result.markdown, /阿沅/);
  assert.match(result.markdown, /护短/);
  assert.match(result.markdown, /不拿她做筹码/);
  assert.match(result.markdown, /其实怕她离开/);
  assert.equal(result.json.characters[0].relations.length, 1);
});

test("null chapter bounds mean no limit", () => {
  const openEnded = rule("不杀无辜", { scope: "book", strength: "hard", fromChapter: null, toChapter: null });
  assert.equal(isActive(openEnded, 1), true);
  assert.equal(isActive(openEnded, 999), true);
  assert.ok(activeConstraints([openEnded], { chapter: 1 }).some((item) => item.constraintId === openEnded.constraintId));
});

test("tag incompatibility becomes a conflict", () => {
  const conflicts = detectConflicts({ cards: [card], constraints: [] });
  assert.ok(conflicts.some((item) => item.kind === "tag-incompatible" && item.personaName === "沈砚"));
});

test("same-scope negation contradiction is flagged; different scope is not", () => {
  assert.equal(statementsContradict("不杀无辜。", "可以杀无辜。"), true);
  assert.equal(statementsContradict("不杀无辜。", "不杀无辜。"), false);
  const a = rule("不杀无辜。", { scope: "book", kind: "taboo", strength: "hard" });
  const b = rule("可以杀无辜。", { scope: "book", kind: "taboo", strength: "hard" });
  const conflicts = detectConflicts({ cards: [], constraints: [a, b] });
  assert.ok(conflicts.some((item) => item.kind === "rule-contradiction"));
});

test("knowledge boundary vs speech sample is flagged", () => {
  const leaky = { ...card, speech: { ...card.speech, samples: [{ text: "我自己的身世，我早就知道了。" }] } };
  const conflicts = detectConflicts({ cards: [leaky], constraints: [] });
  assert.ok(conflicts.some((item) => item.kind === "knowledge-leak"));
});

test("brief includes hard rules and cast; truncation keeps hard rules", () => {
  const constraints = [
    rule("主角不杀无辜。", { scope: "book", strength: "hard" }),
    rule("不向任何人解释自己的恐惧。", { scope: "character", targetId: card.personaId, strength: "hard" }),
  ];
  const brief = buildBrief({ project, cards: [card], constraints, maxChars: 900 });
  assert.match(brief.markdown, /本书铁律/);
  assert.match(brief.markdown, /沈砚/);
  assert.match(brief.markdown, /不杀无辜/);
  assert.equal(brief.json.characters.length, 1);
  assert.equal(brief.json.bookRules.length, 1);
});

test("brief excludes draft cards by default", () => {
  const draft = newCard({ projectId: project.projectId, name: "草稿角色", role: "supporting" });
  const brief = buildBrief({ project, cards: [card, draft], constraints: [], maxChars: 2000 });
  assert.doesNotMatch(brief.markdown, /草稿角色/);
  const withDraft = buildBrief({ project, cards: [card, draft], constraints: [], includeDraft: true, maxChars: 2000 });
  assert.match(withDraft.markdown, /草稿角色/);
});
