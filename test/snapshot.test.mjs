import test from "node:test";
import assert from "node:assert/strict";
import { createSnapshot, diffSnapshots, snapshotHash, verifySnapshot } from "../lib/snapshot.mjs";

const project = { projectId: "p_1", title: "山月记", revision: 3, genre: "仙侠" };
const cards = [
  { personaId: "c_1", name: "沈砚", status: "confirmed", revision: 2, tags: ["temperament.01"] },
  { personaId: "c_2", name: "草稿", status: "draft", revision: 1, tags: [] },
];
const constraints = [{ constraintId: "k_1", statement: "不杀无辜", status: "active", revision: 2 }];
const craft = [{ patternId: "cp_1", status: "confirmed", when: "被追问", does: "反问" }, { patternId: "cp_2", status: "candidate" }];

test("snapshot only includes confirmed/locked cards and confirmed craft", () => {
  const snapshot = createSnapshot({ project, cards, constraints, craft });
  assert.equal(snapshot.cards.length, 1);
  assert.equal(snapshot.craft.length, 1);
  assert.ok(Number.isSafeInteger(snapshot.personaRevision) && snapshot.personaRevision > 0);
  assert.equal(verifySnapshot(snapshot), true);
});

test("kit revision tracks the exported project and payload, independent of export metadata", () => {
  const input = { project, cards, constraints, craft };
  const rev = (patch = {}) => createSnapshot({ ...input, ...patch }).personaRevision;
  const original = rev();
  assert.equal(rev(), original);
  assert.equal(rev({ cards: [cards[0]] }), original);
  assert.notEqual(rev({ project: { ...project, projectId: "p_other" } }), original);
  assert.notEqual(rev({ cards: [{ ...cards[0], name: "新名字" }] }), original);
  assert.notEqual(rev({ constraints: [] }), original);
  assert.notEqual(rev({ craft: [] }), original);
  assert.notEqual(rev({ includeDraft: true }), original);
});

test("tampered snapshot fails verification", () => {
  const snapshot = createSnapshot({ project, cards, constraints, craft });
  snapshot.cards[0].name = "被改";
  assert.throws(() => verifySnapshot(snapshot), /hash/);
});

test("hash is stable across key order", () => {
  const a = createSnapshot({ project, cards, constraints, craft });
  const { hash, ...rest } = a;
  const reordered = Object.fromEntries(Object.entries(rest).reverse());
  assert.equal(snapshotHash(a), snapshotHash(reordered));
});

test("diff reports added/removed/changed", () => {
  const a = createSnapshot({ project, cards, constraints, craft });
  const b = createSnapshot({
    project,
    cards: [cards[0], { ...cards[0], personaId: "c_3", name: "新人" }],
    constraints,
    craft,
  });
  const diff = diffSnapshots(a, b);
  assert.deepEqual(diff.removed, []);
  assert.ok(diff.added.includes("c_3"));
});
