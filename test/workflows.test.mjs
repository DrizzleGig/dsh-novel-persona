import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { PersonaService } from "../lib/service.mjs";
import { PersonaStore } from "../lib/store.mjs";
import { ngramOverlap } from "../lib/core/text.mjs";
import { validateCandidate } from "../lib/learn.mjs";
import { launchBrowser } from "../lib/browser-cdp.mjs";
import { tools } from "../index.js";

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-workflow-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = await new PersonaStore(dir).init();
  const s = new PersonaService({ store });
  const { projectId } = await s.createProject({ title: "甲书" });
  const call = (name, args) => tools.find(tool => tool.name === "persona_" + name).execute({ dir, projectId, ...args });
  const search = async (snippet = "山门前，他将信悄悄递了过去。") => {
    const tags = ["temperament.01"];
    const { searchId } = await s.addManualSearch({ projectId, tags, sources: [{ url: "https://example.org/a", snippet }] });
    return { searchId, projectId, tags };
  };
  return { s, dir, store, projectId, call, search };
}

test("import deduplication is scoped, serialized and requires explicit repeat retention", async t => {
  const { s, store, projectId } = await fixture(t);
  const other = new PersonaService({ store: await new PersonaStore(store.workspace).init() });
  const b = (await s.createProject({ title: "乙" })).projectId;
  const base = { text: "第一章\n人物走过桥头。", kind: "project" };
  await assert.rejects(s.importText(base), { code: "bad-args" });
  await assert.rejects(s.importText({ ...base, projectId: "p_missing" }), { code: "not-found" });
  const request = { ...base, projectId, title: "甲" };
  const results = await Promise.all([s.importText(request), other.importText(request)]);
  assert.equal(results.filter(r => r.deduped).length, 1);
  const id = results[0].work.workId;
  assert.equal(results[1].work.workId, id);
  const ref = await s.importText({ ...request, kind: "reference", title: "参考" });
  assert.equal(ref.work.projectId, "");
  await s.importText({ ...base, projectId: b, title: "乙" });
  assert.equal((await store.listWorks()).length, 3);
  assert.deepEqual((await s.status({ projectId: b })).works.map(w => w.title).sort(), ["乙", "参考"].sort());
  assert.equal((await s.listWorks(projectId)).some(w => w.projectId === b), false);
  const source = path.join("library", "works", id, "source", "source.txt");
  await store.saveSettings({ storeSourceSnapshot: true });
  const repeated = await s.importText(request);
  assert.equal(repeated.canRetain, true);
  assert.equal(await store.readText(source), null);
  const retained = await s.importText({ ...request, title: "另一个标题", retainOnRepeat: true });
  assert.equal(retained.work.workId, id);
  assert.equal(retained.work.title, "甲");
  assert.equal(retained.work.sourceStored, true);
  assert.match(await store.readText(source), /桥头/);
});

test("relative tool paths use the workspace, changed scans cannot silently import", async t => {
  const { s, dir, call } = await fixture(t);
  const root = path.join(dir, "书稿");
  await fs.mkdir(root);
  await fs.writeFile(path.join(root, "a.txt"), "第一章\n出门");
  const args = { path: "书稿", kind: "project", maxDepth: 1, maxBytes: 2000 };
  const plan = await call("scan_folder", { path: args.path, maxDepth: 1, maxBytes: 2000 });
  assert.equal(plan.root, root);
  assert.equal(plan.files.length, 1);
  await fs.writeFile(path.join(root, "b.txt"), "第二章\n回家");
  await assert.rejects(s.startFolderImport({ path: "书稿", planId: plan.planId, maxDepth: 1, maxBytes: 2000 }), { code: "conflict" });
  const fresh = await s.scanFolder(args);
  await fs.rename(path.join(root, "a.txt"), path.join(dir, "old.txt"));
  await fs.writeFile(path.join(root, "a.txt"), "第一章\n离开");
  await assert.rejects(s.startFolderImport({ ...args, kind: "reference", planId: fresh.planId }), { code: "conflict" });
  await assert.rejects(s.importPath({ path: "书稿/a.txt", fingerprint: fresh.files[0].fingerprint }), { code: "conflict" });
  assert.equal((await s.listWorks()).length, 0);
  const last = await s.scanFolder(args);
  const job = await call("start_folder_import", { ...args, planId: last.planId });
  const finished = await s.jobs.wait(job.jobId);
  assert.equal(finished.status, "succeeded", JSON.stringify(finished.error));
  assert.equal(finished.result.imported.length, 2);
  assert.equal((await call("import", { kind: "project", path: "书稿/a.txt" })).deduped, true);
});

test("large job results have an inline summary and durable, retrievable details", async t => {
  const { s, projectId, call } = await fixture(t);
  const result = { imported: [{ title: "甲" }], failed: [{ error: "错".repeat(100001) }], skipped: [] };
  const job = await s.jobs.runNow({ kind: "import-folder", projectId }, async () => result);
  assert.equal(job.status, "succeeded");
  assert.equal(job.result.failedCount, 1);
  assert.equal(job.result.importedCount, 1);
  assert.ok(job.resultRef);
  const response = await call("job_status", { jobId: job.jobId, includeDetails: true });
  assert.deepEqual(response.job.result, result);
  assert.equal((await s.jobs.list()).length, 1);
});

test("no snippet never invokes model, template adoption and final decisions are explicit", async t => {
  const { s, projectId, search, call } = await fixture(t);
  let calls = 0;
  s.llmJson = async () => { calls++; };
  const job = await s.jobs.wait((await s.startLearn(await search(""))).jobId);
  const pattern = job.result.patterns[0];
  assert.equal(calls, 0);
  assert.equal(pattern.sourceKind, "tag-template");
  assert.equal(pattern.generatedBy, "template");
  assert.deepEqual(pattern.evidence, []);
  const spec = { projectId, patternId: pattern.patternId };
  for (const status of [undefined, "accept", "confirmed"]) {
    await assert.rejects(s.confirmCraft({ ...spec, status }), { code: "bad-args" });
  }
  assert.equal((await s.exportSnapshot({ projectId })).craft.length, 0);
  const adopted = (await call("confirm_craft", { ...spec, status: "confirmed", asAuthorHint: true, expectedRevision: 1 })).pattern;
  assert.equal(adopted.sourceKind, "author-hint");
  assert.equal(adopted.adoptedFrom, "tag-template");
  await assert.rejects(s.confirmCraft({ ...spec, status: "rejected", expectedRevision: 1 }), { code: "conflict-revision" });
  assert.equal((await s.exportSnapshot({ projectId })).craft[0].sourceKind, "author-hint");
});

test("concurrent learners deduplicate under the project lock and rejection is final", async t => {
  const { s, projectId, search } = await fixture(t);
  const request = await search();
  s.llmJson = async () => ({ patterns: [] });
  const started = await Promise.all([s.startLearn(request), s.startLearn(request)]);
  const jobs = await Promise.all(started.map(j => s.jobs.wait(j.jobId)));
  assert.ok(jobs.every(j => j.status === "succeeded"), JSON.stringify(jobs.map(j => j.error)));
  assert.equal(jobs.reduce((n, j) => n + j.result.deduped, 0), 1);
  const patterns = await s.listCraft(projectId);
  assert.equal(patterns.length, 1);
  const spec = { projectId, patternId: patterns[0].patternId };
  await s.confirmCraft({ ...spec, status: "rejected" });
  await assert.rejects(s.confirmCraft({ ...spec, status: "confirmed" }), { code: "conflict-revision" });
  assert.equal((await s.brief({ projectId })).json.craft.length, 0);
});

test("project deletion while waiting for the model never recreates a project", async t => {
  const { s, store, projectId, search } = await fixture(t);
  let entered, release;
  const reached = new Promise(resolve => { entered = resolve; });
  const pending = new Promise(resolve => { release = resolve; });
  s.llmJson = async () => { entered(); await pending; return { patterns: [] }; };
  const { jobId } = await s.startLearn(await search());
  await reached;
  await s.deleteProject(projectId);
  release();
  const result = await s.jobs.wait(jobId);
  assert.equal(result.status, "failed");
  assert.equal(result.error.code, "not-found");
  assert.deepEqual(await store.listDirs("projects"), []);
});

test("overlap takes the maximum across sources and malformed secondary evidence invalidates a candidate", () => {
  const exact = "春雨停下以后她沿着石阶走进院子把红灯收进了旧箱子";
  const a = { url: "https://example.org/a", snippet: exact.slice(0, 8) + "无关文字" };
  const b = { url: "https://example.org/b", snippet: exact };
  for (const sources of [[a, b], [b, a]]) {
    assert.equal(ngramOverlap(exact, sources.map(s => s.snippet)), 1);
    const valid = { when: "重返故居", does: "整理遗物", evidence: [{ sourceUrl: b.url, quote: exact }] };
    assert.equal(validateCandidate(valid, { sources, tags: [] }).ok, true);
    assert.equal(validateCandidate({ ...valid, soundsLike: exact }, { sources, tags: [] }).ok, false);
    valid.evidence.push({ sourceUrl: a.url, quote: "没有出现的句子" });
    assert.equal(validateCandidate(valid, { sources, tags: [] }).ok, false);
  }
});

test("runtime without WebSocket fails before touching any browser profile", async t => {
  const { dir, store } = await fixture(t);
  const previous = Object.getOwnPropertyDescriptor(globalThis, "WebSocket");
  try {
    Object.defineProperty(globalThis, "WebSocket", { value: undefined, configurable: true });
    await assert.rejects(launchBrowser({ dir }), { code: "browser-unavailable" });
    await assert.rejects(fs.stat(store.dir("browser/profile")), { code: "ENOENT" });
  } finally {
    if (previous) Object.defineProperty(globalThis, "WebSocket", previous);
    else delete globalThis.WebSocket;
  }
});

test("a second store polling a job cannot race replacement of the same Windows file", async t => {
  const { s, dir, store } = await fixture(t);
  const reader = new PersonaStore(dir);
  const job = await s.jobs.create({ kind: "io-test" });
  const file = store.dir(path.join("jobs", job.jobId + ".json"));
  const { readFile, rename, writeFile } = fs;
  let reading, release, staged;
  const opened = new Promise(resolve => { reading = resolve; });
  const resume = new Promise(resolve => { release = resolve; });
  const ready = new Promise(resolve => { staged = resolve; });
  let held = false, overlap = 0;
  t.mock.method(fs, "readFile", async (location, ...rest) => {
    if (location !== file) return readFile(location, ...rest);
    held = true;
    reading();
    await resume;
    try { return await readFile(location, ...rest); }
    finally { held = false; }
  });
  t.mock.method(fs, "writeFile", async (location, ...rest) => {
    await writeFile(location, ...rest);
    if (location.startsWith(file + ".")) staged();
  });
  t.mock.method(fs, "rename", async (from, to) => {
    if (to === file && held) {
      overlap++;
      throw Object.assign(new Error("reader still holds the destination"), { code: "EPERM" });
    }
    return rename(from, to);
  });
  const polling = reader.getJob(job.jobId);
  await opened;
  const write = store.saveJob({ ...job, status: "running" });
  await ready;
  // A different path must not be queued behind this reader.
  await store.writeJson("jobs/other.json", { ok: true });
  release();
  const [before] = await Promise.all([polling, write]);
  assert.equal(before.status, "queued");
  assert.equal(overlap, 0);
  assert.equal((await reader.getJob(job.jobId)).status, "running");
});

test("a permanent replacement error leaves the original job intact and does not poison future reads", async t => {
  const { s, store } = await fixture(t);
  const job = await s.jobs.create({ kind: "io-test" });
  const denied = t.mock.method(fs, "rename", async () => {
    throw Object.assign(new Error("模拟磁盘写入失败"), { code: "EIO" });
  });
  await assert.rejects(store.saveJob({ ...job, status: "running" }), { code: "EIO" });
  denied.mock.restore();
  assert.deepEqual(await store.getJob(job.jobId), job);
  await store.saveJob({ ...job, status: "running" });
  assert.equal((await store.getJob(job.jobId)).status, "running");
});
