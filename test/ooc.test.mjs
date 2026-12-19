import test from "node:test";
import assert from "node:assert/strict";
import { checkDraft } from "../lib/ooc.mjs";
import { newCard, newConstraint, newProject } from "../lib/schema.mjs";

const project = newProject({ title: "OOC 测试" });
const card = newCard({ projectId: project.projectId, name: "沈砚", role: "protagonist" });
card.status = "confirmed";
card.speech = { tabooWords: ["哥"], samples: [] };
card.knowledge = { knows: [], doesNotKnow: ["自己的身世"], revealAtChapter: 12 };
card.tags = ["temperament.01", "flaw.08"];

test("OOC check reports constraint, taboo and knowledge hits", () => {
  const rule = newConstraint({
    projectId: project.projectId,
    scope: "character",
    targetId: card.personaId,
    kind: "speech",
    strength: "hard",
    statement: "禁止说「随你」。",
  });
  const result = checkDraft({
    text: "沈砚喊了一声哥。沈砚说「随你」。沈砚想起自己的身世。",
    cards: [card],
    constraints: [rule],
    chapter: 3,
  });
  assert.ok(result.violations.some((item) => item.kind === "constraint-quote" && item.quote === "随你" && item.severity === "blocker"));
  assert.ok(result.violations.some((item) => item.kind === "taboo-word" && item.quote === "哥"));
  assert.ok(result.violations.some((item) => item.kind === "knowledge-leak" && item.severity === "blocker"));
  assert.equal(result.stats.blockers >= 2, true);
  assert.ok(result.stats.warnings >= 1);
});

test("knowledge leak is only a warning at/after reveal chapter", () => {
  const result = checkDraft({ text: "他终于知道了自己的身世。", cards: [card], constraints: [], chapter: 12 });
  const hit = result.violations.find((item) => item.kind === "knowledge-leak");
  assert.ok(hit);
  assert.equal(hit.severity, "warning");
});

test("negated knowledge mention is not a leak", () => {
  const result = checkDraft({ text: "他还不知道自己的身世。", cards: [card], constraints: [], chapter: 3 });
  assert.equal(result.violations.some((item) => item.kind === "knowledge-leak"), false);
});

test("separated negation does not hide a clear leak", () => {
  const result = checkDraft({ text: "他不知道，自己的身世其实早已被写进密信。", cards: [card], constraints: [], chapter: 3 });
  assert.equal(result.violations.some((item) => item.kind === "knowledge-leak"), true);
});

test("positive quoted rules and brief-only rules are not check violations", () => {
  const positive = newConstraint({ projectId: project.projectId, statement: "必须说「随你」。", kind: "speech", strength: "hard" });
  const briefOnly = newConstraint({ projectId: project.projectId, statement: "禁止说「好」。", kind: "speech", strength: "hard", enforcement: "brief" });
  const result = checkDraft({ text: "他说「随你」，又说「好」。", cards: [card], constraints: [positive, briefOnly] });
  assert.equal(result.violations.some((item) => item.kind === "constraint-quote"), false);
});

test("double negation is treated as knowing, not as a safe negation", () => {
  const result = checkDraft({ text: "他不是不知道自己的身世。", cards: [card], constraints: [], chapter: 3 });
  assert.equal(result.violations.some((item) => item.kind === "knowledge-leak"), true);
});

test("custom tag incompatibility is checked when tag metadata is supplied", () => {
  const custom = [
    { id: "custom_a", label: "甲", incompatible: ["custom_b"] },
    { id: "custom_b", label: "乙", incompatible: ["custom_a"] },
  ];
  const customCard = { ...card, tags: ["custom_a", "custom_b"] };
  const result = checkDraft({ text: "无关", cards: [customCard], constraints: [], tags: custom });
  assert.ok(result.violations.some((item) => item.kind === "tag-conflict" && item.quote.includes("甲")));
});

test("incompatible tag setup is reported once", () => {
  const a = checkDraft({ text: "无关正文", cards: [card], constraints: [], chapter: 1 });
  const conflicts = a.violations.filter((item) => item.kind === "tag-conflict");
  assert.equal(conflicts.length, 1);
  assert.match(conflicts[0].quote, /冷静|缺陷/);
});

test("empty/irrelevant text produces no false violations", () => {
  const result = checkDraft({ text: "他走进院子，天光很亮。", cards: [card], constraints: [], chapter: 1 });
  assert.equal(result.violations.filter((item) => item.kind !== "tag-conflict").length, 0);
});
