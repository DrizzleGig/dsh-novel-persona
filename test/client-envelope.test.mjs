import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The Client module is a browser bundle, so it is not importable here. Load
 * just its `unwrap` function and exercise the exact source that ships.
 */
async function loadClientUnwrap() {
  const source = await fs.readFile(path.join(root, "client.js"), "utf8");
  const start = source.indexOf("    function unwrap(value) {");
  const end = source.indexOf("\n    function toBase64", start);
  assert.ok(start >= 0 && end > start, "client.js unwrap/boundary not found");
  const factory = new Function(`${source.slice(start, end)}\nreturn unwrap;`);
  return factory();
}

test("client unwraps DSH Remote success envelopes", async () => {
  const unwrap = await loadClientUnwrap();
  assert.deepEqual(unwrap({ ok: true, value: { cards: [{ personaId: "c_1" }] } }), { cards: [{ personaId: "c_1" }] });
  assert.deepEqual(unwrap({ ok: true, value: { project: { projectId: "p_1" } } }), { project: { projectId: "p_1" } });
});

test("client throws the Remote failure reason", async () => {
  const unwrap = await loadClientUnwrap();
  assert.throws(() => unwrap({ ok: false, error: { message: "标签服务暂不可用" } }), /标签服务暂不可用/);
  assert.throws(() => unwrap({ ok: false, error: "remote unavailable" }), /remote unavailable/);
  assert.throws(() => unwrap({ ok: false, message: "fallback reason" }), /fallback reason/);
});

test("client keeps legacy raw values and business ok objects unchanged", async () => {
  const unwrap = await loadClientUnwrap();
  assert.deepEqual(unwrap({ cards: [] }), { cards: [] });
  assert.deepEqual(unwrap({ ok: true, removedFromCards: 0 }), { ok: true, removedFromCards: 0 });
  assert.equal(unwrap(null), null);
});
