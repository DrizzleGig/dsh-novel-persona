import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PersonaStore } from "../lib/store.mjs";

async function tempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-store-"));
  const store = new PersonaStore(dir);
  await store.init();
  return { dir, store };
}

test("store creates manifest/settings under .dsh-novel-persona", async () => {
  const { dir, store } = await tempStore();
  assert.equal(store.root, path.join(dir, ".dsh-novel-persona"));
  const manifest = await store.readJson("manifest.json", null);
  assert.equal(manifest.schemaVersion, 1);
  const settings = await store.getSettings();
  assert.equal(settings.storeSourceSnapshot, false);
  assert.equal(settings.allowWebSearch, true);
});

test("project/card/constraint CRUD persists and re-reads", async () => {
  const { store } = await tempStore();
  const project = { schemaVersion: 1, projectId: "p_test", title: "测试", revision: 1, createdAt: "x", updatedAt: "x" };
  await store.saveProject(project);
  await store.saveCard("p_test", { schemaVersion: 1, personaId: "c_1", projectId: "p_test", name: "沈砚", revision: 1 });
  await store.saveConstraint("p_test", { schemaVersion: 1, constraintId: "k_1", projectId: "p_test", statement: "不杀无辜", revision: 1 });
  assert.equal((await store.getProject("p_test")).title, "测试");
  assert.equal((await store.listCards("p_test"))[0].name, "沈砚");
  assert.equal((await store.listConstraints("p_test"))[0].statement, "不杀无辜");
});

test("path escape is rejected", async () => {
  const { store } = await tempStore();
  assert.throws(() => store.resolveInside("../../etc/passwd"), /路径越界/);
  assert.throws(() => store.resolveInside("C:\\Windows\\win.ini"), /路径越界/);
});

test("settings merge keeps defaults", async () => {
  const { store } = await tempStore();
  const next = await store.saveSettings({ themeId: "mint", storeSourceSnapshot: true });
  assert.equal(next.themeId, "mint");
  assert.equal(next.storeSourceSnapshot, true);
  assert.equal(next.allowWebSearch, true);
});

test("project lock serializes and resolves", async () => {
  const { store } = await tempStore();
  let order = [];
  await Promise.all([
    store.withProjectLock("p_test", async () => { order.push("a"); await new Promise((r) => setTimeout(r, 20)); order.push("a2"); }),
    store.withProjectLock("p_test", async () => { order.push("b"); }),
  ]);
  assert.deepEqual(order, ["a", "a2", "b"]);
});
