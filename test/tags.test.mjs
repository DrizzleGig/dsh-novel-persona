import test from "node:test";
import assert from "node:assert/strict";
import { allBuiltinTags, getTag, listTags, normalizeTagPack } from "../lib/tags.mjs";
import { TAG_DIMENSIONS } from "../lib/schema.mjs";

test("builtin tag pack has 304 tags across 11 dimensions", () => {
  const tags = allBuiltinTags();
  assert.equal(tags.length, 304);
  const counts = {};
  for (const tag of tags) counts[tag.dimension] = (counts[tag.dimension] || 0) + 1;
  assert.deepEqual(counts, {
    temperament: 28, moral: 24, motivation: 26, action: 30, social: 28,
    emotion: 28, stress: 20, flaw: 30, speech: 30, arc: 20, archetype: 40,
  });
  for (const dimension of TAG_DIMENSIONS) assert.ok(counts[dimension] > 0, dimension);
});

test("every builtin tag has the eight required fields", () => {
  for (const tag of allBuiltinTags()) {
    assert.ok(tag.id);
    assert.ok(tag.label);
    assert.ok(tag.dimension);
    assert.ok(tag.summary.length > 3, tag.label);
    assert.ok(Array.isArray(tag.markers) && tag.markers.length > 0, tag.label);
    assert.ok(Array.isArray(tag.craft) && tag.craft.length > 0, tag.label);
    assert.ok(Array.isArray(tag.pitfalls) && tag.pitfalls.length > 0, tag.label);
    assert.equal(tag.source, "builtin");
  }
});

test("search matches label and alias; dimension filter works", () => {
  const calm = listTags({ q: "冷静" });
  assert.ok(calm.some((tag) => tag.label === "冷静"));
  assert.ok(listTags({ q: "沉着" }).some((tag) => tag.id === getTag("temperament.01").id));
  const speech = listTags({ dimension: "speech" });
  assert.equal(speech.length, 30);
  assert.ok(speech.every((tag) => tag.dimension === "speech"));
});

test("custom tag pack normalizes and rejects duplicate ids", () => {
  const pack = normalizeTagPack({
    packId: "test-pack",
    name: "测试包",
    tags: [{ label: "自定义", dimension: "flaw", markers: ["会犹豫"], craft: ["写代价"], pitfalls: ["只写萌点"] }],
  });
  assert.equal(pack.tags.length, 1);
  assert.equal(pack.tags[0].source, "custom");
  assert.throws(() => normalizeTagPack({
    tags: [
      { id: "x.1", label: "A", dimension: "flaw" },
      { id: "x.1", label: "B", dimension: "flaw" },
    ],
  }), /重复/);
});
