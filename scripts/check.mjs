// Exercise the npm artifact without installing optional DSH peers or contacting a registry.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const root = fileURLToPath(new URL("../", import.meta.url));
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "persona-pack-"));
const read = file => fs.readFile(path.join(tmp, "package", file), "utf8");
const load = file => import(pathToFileURL(path.join(tmp, "package", file)).href);
try {
  const args = ["pack", "--json", "--ignore-scripts", "--pack-destination", tmp];
  const [pack] = JSON.parse(execFileSync(process.env.npm_execpath ? process.execPath : "npm",
    process.env.npm_execpath ? [process.env.npm_execpath, ...args] : args, { cwd: root, encoding: "utf8" }));
  execFileSync("tar", ["-xzf", path.join(tmp, pack.filename), "-C", tmp]);
  await fs.cp(path.join(root, "node_modules/fflate"), path.join(tmp, "node_modules/fflate"), { recursive: true, dereference: true });
  const pkg = JSON.parse(await read("package.json"));
  const { tools } = await load("index.js");
  const { PACKAGE_VERSION } = await load("lib/version.mjs");
  const { allBuiltinTags } = await load("lib/tags.mjs");
  const { DESCRIPTORS } = await load("lib/remote-contract.js");
  assert.ok(tools.some(t => t.name === "persona_brief"));
  assert.equal(PACKAGE_VERSION, pkg.version);
  const source = await read("client.js");
  assert.equal(source.match(/const VERSION = "([^"]+)"/)?.[1], pkg.version);
  const fallback = JSON.parse(source.match(/const FALLBACK_TAGS = (\[[\s\S]*?\]);/)[1]);
  const keys = list => list.map(t => [t.id, t.dimension, t.label]).sort();
  assert.equal(fallback.length, 304);
  assert.deepEqual(keys(fallback), keys(allBuiltinTags()));
  let factory, descriptors;
  const window = { __ModuleLoader__: { load(spec) { factory = spec.factory; } } };
  vm.runInNewContext(source, { window });
  const ctx = {
    remote: { $mount: async spec => { descriptors = spec.descriptors; } },
    get: () => ({ register() {} }), effect: fn => fn(), inject: (_, fn) => fn(ctx),
    slots: { inject: (_, fn) => fn(), register() {} },
  };
  await factory(() => ({})).apply(ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(descriptors)), JSON.parse(JSON.stringify(DESCRIPTORS)));
  const host = await read("lib/remote.js");
  for (const { method } of DESCRIPTORS) assert.ok(host.includes("async " + method + "("), method);
  console.log(`Packed ${pkg.name}@${pkg.version} · ${pack.files.length} files · ${tools.length} tools · ${descriptors.length} Remote methods · ${fallback.length} tags`);
} finally {
  await fs.rm(tmp, { recursive: true, force: true, maxRetries: 3 });
}
