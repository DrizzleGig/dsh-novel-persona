import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGE_VERSION } from "../lib/version.mjs";
import { PersonaStore } from "../lib/store.mjs";
import { PersonaService } from "../lib/service.mjs";
import { createSnapshot } from "../lib/snapshot.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function tempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-version-"));
  const store = new PersonaStore(dir);
  await store.init();
  return { dir, store };
}

test("package version is read from package.json", async () => {
  const pkg = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(PACKAGE_VERSION, pkg.version);
  assert.match(PACKAGE_VERSION, /^\d+\.\d+\.\d+/);
});

test("manifest, status and snapshot carry the package version", async () => {
  const { store } = await tempStore();
  const manifest = await store.readJson("manifest.json", null);
  assert.equal(manifest.packageVersion, PACKAGE_VERSION);

  const service = new PersonaService({ store });
  const status = await service.status();
  assert.equal(status.packageVersion, PACKAGE_VERSION);

  const project = await service.createProject({ title: "版本测试" });
  const snapshot = createSnapshot({ project });
  assert.equal(snapshot.personaVersion, PACKAGE_VERSION);
});
