import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { apply, tools } from "../index.js";
import { DESCRIPTORS } from "../lib/remote-contract.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("package metadata is a DSH bundle with client and data", async () => {
  const pkg = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(pkg.name, "dsh-novel-persona");
  assert.equal(pkg.version, "0.2.2");
  assert.ok(pkg.engines.dsh);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.dsh.bundle.patch, "./cordis.patch.yml");
  assert.equal(pkg.dsh.client.platform, "web");
  assert.ok(pkg.files.includes("data"));
  assert.ok(pkg.files.includes("client.js"));
  assert.ok(pkg.dependencies.fflate);
});

test("tool surface includes import/brief/learn/snapshot", () => {
  const names = tools.map((tool) => tool.name);
  for (const name of [
    "persona_status", "persona_create_project", "persona_save_card", "persona_save_constraint",
    "persona_brief", "persona_check", "persona_import", "persona_scan_folder",
    "persona_save_tag", "persona_delete_tag", "persona_add_manual_search", "persona_fetch_url",
    "persona_start_folder_import", "persona_discover", "persona_learn",
    "persona_export_snapshot", "persona_confirm_craft",
  ]) assert.ok(names.includes(name), name);
  assert.ok(tools.length >= 15);
});

test("locale, icon, detail and patch files exist", async () => {
  for (const file of ["locale/zh-CN.json", "locale/en.json", "icon.svg", "docs/DETAIL.md", "cordis.patch.yml", "data/tags/zh-core.json"]) {
    const stat = await fs.stat(path.join(root, file));
    assert.ok(stat.size > 0, file);
  }
  const patch = await fs.readFile(path.join(root, "cordis.patch.yml"), "utf8");
  assert.match(patch, /dsh-novel-persona\/remote/);
});

test("apply registers every tool and cleans up via ctx.effect", () => {
  const registered = [];
  const disposers = [];
  const ctx = {
    tools: { register: (definition) => { registered.push(definition.name); return () => undefined; } },
    effect: (fn) => { const disposer = fn(); disposers.push(disposer); return () => undefined; },
  };
  apply(ctx);
  assert.equal(registered.length, tools.length);
  assert.ok(registered.includes("persona_brief"));
  assert.equal(disposers.length, tools.length);
});

test("remote descriptors cover custom tags and browser helpers", () => {
  const names = DESCRIPTORS.map((descriptor) => descriptor.method);
  for (const name of ["listTags", "saveTag", "deleteTag", "discover", "addManualSearch", "fetchUrl", "learn"]) {
    assert.ok(names.includes(name), name);
  }
  assert.equal(DESCRIPTORS[0].namespace, "personaPanel");
  assert.equal(DESCRIPTORS[0].id.startsWith("dsh-novel-persona#personaPanel/"), true);
});

test("client ships a 304-tag fallback list", async () => {
  const source = await fs.readFile(path.join(root, "client.js"), "utf8");
  const match = source.match(/const FALLBACK_TAGS = (\[[\s\S]*?\]);/);
  assert.ok(match, "FALLBACK_TAGS missing");
  const tags = JSON.parse(match[1]);
  assert.equal(tags.length, 304);
  assert.ok(tags.every((tag) => tag.id && tag.label && tag.dimension));
});

test("no runtime import of another novel plugin", async () => {
  const files = [];
  async function walk(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === "test" || entry.name === "scripts") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.(mjs|js)$/.test(entry.name)) files.push(full);
    }
  }
  await walk(path.join(root, "lib"));
  for (const file of files) {
    const text = await fs.readFile(file, "utf8");
    assert.doesNotMatch(text, /from\s+["'](?:dsh-novel-|@deepseek-ai\/dsh-novel-)/, file);
  }
});
