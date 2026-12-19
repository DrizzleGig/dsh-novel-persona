import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PersonaStore } from "../lib/store.mjs";
import { PersonaService } from "../lib/service.mjs";
import { validateCandidate } from "../lib/learn.mjs";

const tags = ["temperament.01"];
const sources = [
  { url: "https://example.org/a", title: "甲", snippet: "她把信塞进抽屉。" },
  { url: "https://example.org/b", title: "乙", snippet: "他推开了那扇蓝色的门。" },
];

async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-stability-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = await new PersonaStore(dir).init();
  const calls = [];
  const web = { async search(request) { calls.push(request); return { sources }; } };
  const service = new PersonaService({ store, ctx: { web } });
  const { projectId } = await service.createProject({ title: "甲书" });
  return { service, store, calls, projectId };
}

test("default rule is effective, invalid targets and foreign cards are rejected", async t => {
  const { service, projectId } = await setup(t);
  const statement = "禁止提及「红灯」";
  const save = patch => service.saveConstraint({ projectId, constraint: { statement, ...patch } });
  assert.equal((await save({})).scope, "book");
  assert.match((await service.brief({ projectId })).markdown, /红灯/);
  assert.equal((await service.check({ projectId, text: "红灯" })).stats.blockers, 1);
  const other = await service.createProject({ title: "乙书" });
  const { card } = await service.saveCard({ projectId: other.projectId, card: { name: "沈砚" } });
  await assert.rejects(save({ scope: "character" }), { code: "bad-args" });
  await assert.rejects(save({ scope: "character", targetId: card.personaId }), { code: "not-found" });
  await assert.rejects(save({ scope: "book", targetId: card.personaId }), { code: "bad-args" });
  await assert.rejects(service.saveCard({ projectId, card }));
  assert.equal((await service.listConstraints(projectId)).length, 1);
});

test("changes require a baseline, concurrent writes have one winner, deleted entities stay deleted", async t => {
  const { service, projectId, store } = await setup(t);
  const { constraintId } = await service.saveConstraint({ projectId, constraint: { scope: "book", statement: "初始" } });
  const edit = (statement, expectedRevision, api = service) =>
    api.saveConstraint({ projectId, constraint: { constraintId, statement }, expectedRevision });
  await assert.rejects(edit("无基线"), { code: "conflict-revision" });
  assert.equal((await edit("新内容", 1)).revision, 2);
  await assert.rejects(edit("过期稿", 1), { code: "conflict-revision" });
  const other = new PersonaService({ store: new PersonaStore(store.workspace) });
  const results = await Promise.allSettled([edit("甲", 2), edit("乙", 2, other)]);
  const winner = results.filter(r => r.status === "fulfilled");
  assert.equal(winner.length, 1);
  assert.equal(results.find(r => r.status === "rejected").reason.code, "conflict-revision");
  assert.deepEqual(await service.listConstraints(projectId), [winner[0].value]);
  await assert.rejects(service.deleteConstraint(projectId, constraintId), { code: "conflict-revision" });
  await service.deleteConstraint(projectId, constraintId, 3);
  await assert.rejects(edit("复活", 3), { code: "not-found" });
  const { card } = await service.saveCard({ projectId, card: { name: "沈砚" } });
  await assert.rejects(service.deleteCard(projectId, card.personaId), { code: "conflict-revision" });
  await service.deleteCard(projectId, card.personaId, card.revision);
  await assert.rejects(service.saveCard({ projectId, card, expectedRevision: 1 }), { code: "not-found" });
  assert.deepEqual(await service.listCards(projectId), []);
});

test("a deleted project remains absent after a late update", async t => {
  const { service, projectId, store } = await setup(t);
  assert.equal(await service.deleteProject(projectId), true);
  await assert.rejects(service.updateProject({ projectId, title: "旧稿" }), { code: "not-found" });
  assert.deepEqual(await service.listProjects(), []);
  assert.deepEqual(await fs.readdir(store.dir("projects")), []);
});

test("same payload reuses an immutable export, adding a card changes both revision and hash", async t => {
  const { service, projectId } = await setup(t);
  const add = name => service.saveCard({ projectId, card: { name, status: "confirmed" } });
  await add("沈砚");
  const a = await service.exportSnapshot({ projectId });
  await add("阿沅");
  const b = await service.exportSnapshot({ projectId });
  assert.notEqual(a.personaRevision, b.personaRevision);
  assert.notEqual(a.hash, b.hash);
  assert.deepEqual(await service.exportSnapshot({ projectId }), b);
  assert.equal((await service.listSnapshots(projectId)).length, 2);
});

test("corrupt snapshot is never overwritten on repeat export", async t => {
  const { service, projectId, store } = await setup(t);
  const { snapshotId } = await service.exportSnapshot({ projectId });
  const file = store.dir(path.join("projects", projectId, "snapshots", snapshotId + ".json"));
  await fs.writeFile(file, "null");
  await assert.rejects(service.exportSnapshot({ projectId }), { code: "storage-corrupt" });
  assert.equal(await fs.readFile(file, "utf8"), "null");
});

test("corrupt settings stay untouched and network search stays off", async t => {
  const { store, service, projectId, calls } = await setup(t);
  const file = store.dir("settings.json");
  await store.saveSettings({ allowWebSearch: false });
  for (const bad of ['{"allowWebSearch":false,', 'null', '{}', '{"allowWebSearch":"false"}']) {
    await fs.writeFile(file, bad);
    await store.init();
    const settings = await service.getSettings();
    assert.equal(settings.allowWebSearch, false);
    assert.equal(settings.storeSourceSnapshot, false);
    assert.match(settings.settingsWarning, /settings.json/);
    await assert.rejects(service.saveSettings({ themeId: "mint" }), { code: "storage-corrupt" });
    await assert.rejects(service.discover({ projectId, tags }), { code: "web-unavailable" });
    assert.equal(await fs.readFile(file, "utf8"), bad);
  }
  assert.equal(calls.length, 0);
});

test("brief honors all strengths, enforcement and chapter ranges", async t => {
  const { service, projectId } = await setup(t);
  for (const [word, patch] of [["红灯", {}], ["青灯", { strength: "strong" }], ["黄灯", { strength: "soft" }],
    ["紫灯", { enforcement: "check" }], ["白灯", { fromChapter: 1, toChapter: 2 }]]) {
    await service.saveConstraint({ projectId, constraint: { scope: "book", statement: "不得提及「" + word + "」", ...patch } });
  }
  for (const chapter of [undefined, null, 1, 3]) {
    const { markdown, json } = await service.brief({ projectId, chapter });
    for (const output of [markdown, JSON.stringify(json)]) {
      for (const word of ["红灯", "青灯", "黄灯"]) assert.ok(output.includes(word));
      assert.equal(output.includes("紫灯"), false);
      assert.equal(output.includes("白灯"), chapter !== 3);
    }
  }
});

test("when hard rules alone exceed the budget, preserve them and report overflow", async t => {
  const { service, projectId } = await setup(t);
  const statement = "铁".repeat(680) + "不可弃友";
  await service.saveConstraint({ projectId, constraint: { scope: "book", statement } });
  const brief = await service.brief({ projectId, maxChars: 600 });
  assert.ok(brief.markdown.includes(statement));
  assert.equal(brief.json.hardRulesExceedBudget, true);
});

test("long description cannot displace a character hard rule", async t => {
  const { service, projectId } = await setup(t);
  const { card } = await service.saveCard({ projectId, card: { name: "沈砚", status: "confirmed", summary: "长".repeat(720) } });
  await service.saveConstraint({ projectId, constraint: { scope: "character", targetId: card.personaId, statement: "绝不弃友" } });
  const brief = await service.brief({ projectId, maxChars: 600 });
  assert.match(brief.markdown, /绝不弃友/);
  assert.ok(brief.markdown.length <= 600 && brief.json.truncated);
});

test("mutual custom incompatibilities are shown once in each view", async t => {
  const { service, projectId } = await setup(t);
  await service.saveTag({ projectId, id: "custom_a", label: "甲", incompatible: ["custom_b"] });
  await service.saveTag({ projectId, id: "custom_b", label: "乙", incompatible: ["custom_a"] });
  await service.saveCard({ projectId, card: { name: "沈砚", status: "confirmed", tags: ["custom_a", "custom_b"] } });
  assert.equal((await service.conflicts(projectId)).length, 1);
  assert.equal((await service.brief({ projectId })).json.conflicts.length, 1);
  assert.equal((await service.check({ projectId, text: "出门" })).violations.length, 1);
});

test("search uses the free query, isolates book and limit, rejects foreign learning", async t => {
  const { service, projectId, calls } = await setup(t);
  const other = await service.createProject({ title: "乙书" });
  const req = { tags, query: "雪山客栈", maxResults: 1 };
  const a = await service.discover({ projectId, ...req });
  assert.deepEqual(a.queries, calls.map(c => c.query));
  assert.match(calls[0].query, /雪山客栈/);
  const b = await service.discover({ projectId: other.projectId, ...req });
  assert.equal(b.projectId, other.projectId);
  assert.notEqual(a.searchId, b.searchId);
  assert.equal((await service.discover({ projectId, ...req, maxResults: 8 })).cached, false);
  await assert.rejects(service.startLearn({ projectId: other.projectId, searchId: a.searchId, tags }), { code: "bad-args" });
  assert.equal((await service.listJobs(other.projectId)).length, 0);
});

test("each evidence quote must belong to its own source", () => {
  const validate = evidence => validateCandidate({ when: "出门", does: "开门", evidence }, { sources, tags: [] });
  assert.equal(validate([{ sourceUrl: sources[0].url, quote: sources[1].snippet }]).ok, false);
  assert.equal(validate([{ sourceUrl: "https://example.org/x", quote: sources[0].snippet }]).ok, false);
  const both = validate(sources.map(s => ({ sourceUrl: s.url, quote: s.snippet })));
  assert.deepEqual(both.pattern.evidence.map(e => e.url), sources.map(s => s.url));
});

test("cancel during model await prevents fallback and writes even after the model returns", { timeout: 15000 }, async t => {
  const { service, projectId } = await setup(t);
  const { searchId } = await service.addManualSearch({ projectId, sources, tags });
  let release, entered, finished;
  const gate = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { entered = resolve; });
  const done = new Promise(resolve => { finished = resolve; });
  const run = service.jobs.run.bind(service.jobs);
  service.jobs.run = (...args) => run(...args).finally(finished);
  service.llmJson = async () => { entered(); await gate; return { patterns: [] }; };
  const { jobId } = await service.startLearn({ projectId, searchId, tags });
  await started;
  assert.equal((await service.cancelJob(jobId)).status, "canceled");
  release();
  await done;
  assert.equal((await service.jobStatus(jobId)).status, "canceled");
  assert.deepEqual(await service.listCraft(projectId), []);
});

test("empty model response is visibly degraded to templates", async t => {
  const { service, projectId } = await setup(t);
  const { searchId } = await service.addManualSearch({ projectId, sources, tags });
  service.llmJson = async () => ({ patterns: [] });
  const { jobId } = await service.startLearn({ projectId, searchId, tags });
  const { result } = await service.jobs.wait(jobId);
  assert.equal(result.modelResponded, true);
  assert.equal(result.modelUsed, false);
  assert.match(result.degraded, /未返回可采纳/);
  assert.ok(result.patterns.length && result.patterns.every(p => p.status === "candidate"));
});
