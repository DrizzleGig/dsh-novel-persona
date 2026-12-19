import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { PersonaService } from "../lib/service.mjs";
import { PersonaStore } from "../lib/store.mjs";
import { tools } from "../index.js";

async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-integrity-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = await new PersonaStore(dir).init();
  const s = new PersonaService({ store });
  const { projectId } = await s.createProject({ title: "试验" });
  const card = async (name, extra) => (await s.saveCard({ projectId, card: { name, status: "confirmed", ...extra } })).card;
  const rule = (statement, extra) => s.saveConstraint({ projectId, constraint: { statement, ...extra } });
  return { s, store, dir, projectId, card, rule };
}

test("a damaged or misplaced entity cannot turn a failed check into a pass or an incomplete export", async t => {
  const { s, store, projectId, rule, card } = await setup(t);
  const { constraintId } = await rule("禁止「海棠」");
  const { personaId } = await card("沈砚");
  const check = () => s.check({ projectId, text: "海棠" });
  assert.equal((await check()).stats.blockers, 1);
  for (const rel of ["constraints/" + constraintId, "cards/" + personaId]) {
    const file = store.dir(path.join("projects", projectId, rel + ".json"));
    const orig = await fs.readFile(file, "utf8");
    for (const broken of ['{"broken":', "null", "{}", JSON.stringify({ ...JSON.parse(orig), projectId: "p_other" })]) {
      await fs.writeFile(file, broken);
      for (const f of [check, () => s.brief({ projectId }), () => s.exportSnapshot({ projectId })]) {
        await assert.rejects(f, { code: "storage-corrupt" });
      }
      assert.equal(await fs.readFile(file, "utf8"), broken);
    }
    await fs.writeFile(file, orig);
    assert.equal((await check()).stats.blockers, 1);
  }
  assert.deepEqual(await s.listSnapshots(projectId), []);
  await s.deleteProject(projectId);
  await assert.rejects(check, { code: "not-found" });
});

test("invalid tag files survive save, and a project delete never falls through to global", async t => {
  const { s, store, projectId, card } = await setup(t);
  const tag = await s.saveTag({ label: "共用" });
  await card("甲", { tags: [tag.id] });
  await s.deleteTag(tag.id, { projectId });
  assert.equal((await s.getTag(tag.id)).label, "共用");
  for (const pid of [projectId, ""]) {
    const file = pid ? "projects/" + pid + "/tags/custom.json" : "tags/custom.json";
    for (const bad of ["[", "null", "{}", "[{}]"]) {
      await store.writeText(file, bad);
      await assert.rejects(s.saveTag({ projectId: pid, label: "新" }), { code: "storage-corrupt" });
      assert.equal(await store.readText(file), bad);
    }
    await store.writeJson(file, []);
  }
});

test("tag deletion interrupted by a project lock is retryable", async t => {
  const { s, store, projectId, card } = await setup(t);
  const tag = await s.saveTag({ label: "本书", projectId });
  await card("甲", { tags: [tag.id] });
  const file = store.dir("projects/." + projectId + ".lock");
  await fs.writeFile(file, "", { flag: "wx" });
  await assert.rejects(s.deleteTag(tag.id, { projectId }), { code: "conflict" });
  await fs.unlink(file);
  await s.deleteTag(tag.id, { projectId });
  assert.deepEqual((await s.listCards(projectId))[0].tags, []);
  assert.deepEqual(await store.getProjectTags(projectId), []);
});

test("locked cards require an explicit unlock and stale embedded revisions and deletes fail", async t => {
  const { s, projectId, card, rule } = await setup(t);
  const a = await card("甲", { status: "locked" });
  await assert.rejects(s.saveCard({ projectId, card: { ...a, name: "乙" } }), { code: "conflict" });
  await assert.rejects(s.deleteCard(projectId, a.personaId, 1), { code: "conflict" });
  const b = await s.saveCard({ projectId, card: { personaId: a.personaId, status: "confirmed" }, expectedRevision: 1, unlock: true });
  assert.equal(b.card.status, "confirmed");
  await assert.rejects(s.saveCard({ projectId, card: a }), { code: "conflict-revision" });
  await assert.rejects(s.deleteCard(projectId, a.personaId, 1), { code: "conflict-revision" });
  const r = await rule("旧");
  await rule("新", { ...r, statement: "新" });
  await assert.rejects(s.saveConstraint({ projectId, constraint: r }), { code: "conflict-revision" });
  await assert.rejects(s.deleteConstraint(projectId, r.constraintId, 1), { code: "conflict-revision" });
});

test("more than eight confirmed people cannot silently hide a hard rule, even in compact rendering", async t => {
  const { s, dir, projectId, card, rule } = await setup(t);
  const people = [];
  for (let n = 0; n < 10; n++) people.push(await card("A" + n, { aliases: ["同名"], summary: "长".repeat(600) }));
  const hero = await card("Z主角", { role: "protagonist" });
  await rule("禁止「黑玫瑰」", { targetId: hero.personaId });
  await rule("禁止「蓝玫瑰」", { targetId: people[9].personaId });
  const args = { dir, projectId, maxChars: 600 };
  const tool = tools.find(t => t.name === "persona_brief");
  const b = await tool.execute(args);
  assert.match(b.markdown, /黑玫瑰/);
  assert.match(b.markdown, /蓝玫瑰/);
  assert.equal(b.json.truncated, true);
  assert.ok(b.json.omittedCast.length >= 3);
  const rendered = tool.output.render(args, b)[0].text;
  assert.ok(rendered.length <= 600);
  assert.match(rendered, /蓝玫瑰/);
  await assert.rejects(s.brief({ projectId, cast: ["同名"] }), { code: "bad-args" });
  assert.doesNotMatch((await s.brief({ projectId, cast: [hero.personaId] })).markdown, /蓝玫瑰/);
});

test("invalid ranges and overlong statements fail, disjoint chapters never contradict", async t => {
  const { s, rule, projectId } = await setup(t);
  await assert.rejects(rule("长".repeat(1201)), { code: "bad-args" });
  for (const fromChapter of [0, -1, 1.2, 7, "abc"]) {
    await assert.rejects(rule("无效", { fromChapter, toChapter: 6 }), { code: "bad-args" });
  }
  await rule("禁止「夜雨」", { fromChapter: 1, toChapter: 3 });
  const other = await rule("必须「夜雨」", { fromChapter: 4, toChapter: "" });
  assert.equal(other.toChapter, null);
  assert.deepEqual(await s.conflicts(projectId), []);
  assert.match((await s.brief({ projectId, chapter: 4 })).markdown, /必须/);
});

test("check distinguishes attributed speech, other speakers and narration, including one-character names", async t => {
  const { s, projectId, card, rule } = await setup(t);
  const a = await card("沈砚", { knowledge: { doesNotKnow: ["暗道"], revealAtChapter: 5 } });
  await card("阿沅");
  await rule("禁止称呼「哥」", { targetId: a.personaId, kind: "speech" });
  await rule("称呼师父为「师尊」", { targetId: a.personaId, kind: "speech" });
  const check = (text, chapter = 2) => s.check({ projectId, text, chapter });
  const hit = await check("沈砚说：“哥！”");
  assert.equal(hit.stats.blockers, 1);
  assert.equal(hit.violations[0].offset, 5);
  assert.ok(hit.violations[0].context.includes("沈砚"));
  assert.equal((await check("阿沅说：“哥，暗道！”")).stats.blockers, 0);
  const pronoun = await check("他喊了一声哥，说「哥」，又想起暗道。");
  assert.ok(pronoun.violations.every(v => v.needsReview) && pronoun.stats.warnings >= 2);
  assert.equal((await check("他沿着暗道前进。")).stats.blockers, 0);
  assert.equal((await check("沈砚说：“师尊！”")).violations.length, 0);
  assert.equal((await check("沈砚知道暗道。")).stats.blockers, 1);
  assert.equal((await check("沈砚知道暗道。", null)).stats.blockers, 0);
  assert.doesNotMatch((await s.brief({ projectId, chapter: 6 })).markdown, /不知道：暗道/);
});

test("export excludes invalid targets and reports section differences and compatibility risks", async t => {
  const { s, projectId, card, rule } = await setup(t);
  const a = await card("甲");
  const draft = await card("草稿", { status: "draft" });
  await rule("待修复", { targetId: a.personaId });
  await rule("仅草稿", { targetId: draft.personaId });
  await s.deleteCard(projectId, a.personaId, 1);
  const first = await s.exportSnapshot({ projectId });
  assert.deepEqual(first.constraints, []);
  const r = await rule("检查用", { enforcement: "check", fromChapter: 3 });
  const preview = await s.previewSnapshot({ projectId });
  assert.equal(preview.warnings.length >= 3, true);
  assert.equal((await s.listSnapshots(projectId)).length, 1);
  const second = await s.exportSnapshot({ projectId, expectedSnapshotId: preview.snapshotId });
  const diff = await s.diffSnapshots(projectId, first.snapshotId, second.snapshotId);
  assert.deepEqual(diff.constraints.added, [r.constraintId]);
  await rule("又有变更");
  await assert.rejects(s.exportSnapshot({ projectId, expectedSnapshotId: preview.snapshotId }), { code: "conflict-revision" });
});

test("interrupted global cleanup is resumed without double-touching cards", async t => {
  const { s, store, projectId, card } = await setup(t);
  const other = (await s.createProject({ title: "乙书" })).projectId;
  const tag = await s.saveTag({ label: "共用", scope: "global" });
  const a = await card("甲", { tags: [tag.id] });
  const b = (await s.saveCard({ projectId: other, card: { name: "乙", tags: [tag.id] } })).card;
  assert.deepEqual(await s.globalTagUsage(tag.id), { books: 2, cards: 2, total: 2 });
  const save = store.saveCard.bind(store);
  let i = 0;
  store.saveCard = async (...args) => {
    if (++i === 2) throw new Error("模拟写入中断");
    return save(...args);
  };
  const remove = () => s.deleteTag(tag.id, { scope: "global" });
  await assert.rejects(remove(), /模拟写入中断/);
  assert.equal((await s.getTag(tag.id)).label, "共用");
  await assert.rejects(card("丙", { tags: [tag.id] }), { code: "conflict" });
  store.saveCard = save;
  await remove();
  for (const c of [a, b]) {
    const fresh = await store.getCard(c.projectId, c.personaId);
    assert.equal(fresh.revision, c.revision + 1);
    assert.deepEqual(fresh.tags, []);
  }
  assert.equal((await remove()).alreadyDeleted, true);
  assert.deepEqual(await store.listJsonFiles(".tmp"), []);
});

test("an unreadable rule fails closed and restoration restores the blocker", async t => {
  const { s, store, projectId, rule } = await setup(t);
  const r = await rule("禁止「旧信」");
  const file = store.dir(path.join("projects", projectId, "constraints", r.constraintId + ".json"));
  const read = fs.readFile;
  const original = await read(file);
  const check = () => s.check({ projectId, text: "旧信" });
  const denied = t.mock.method(fs, "readFile", async (filename, ...args) => {
    if (filename === file) throw Object.assign(new Error("模拟读取失败"), { code: "EACCES" });
    return read(filename, ...args);
  });
  await assert.rejects(check(), { code: "storage-corrupt" });
  await assert.rejects(s.exportSnapshot({ projectId }), { code: "storage-corrupt" });
  await assert.rejects(s.saveConstraint({ projectId, constraint: { ...r, statement: "新" } }), { code: "storage-corrupt" });
  denied.mock.restore();
  assert.deepEqual(await read(file), original);
  assert.equal((await check()).stats.blockers, 1);
});

test("corrupt craft and wrongly-owned evidence block dependent operations and keep original bytes", async t => {
  const { s, store, projectId } = await setup(t);
  const pattern = { schemaVersion: 1, projectId, patternId: "cp_a", status: "candidate", when: "担心", does: "看门口" };
  const spec = { projectId, patternId: pattern.patternId, status: "confirmed", asAuthorHint: true };
  const file = path.join("projects", projectId, "craft", "cp_a.json");
  for (const bad of ["null", "{", "{}", JSON.stringify({ ...pattern, projectId: "p_other" }), JSON.stringify({ ...pattern, evidence: [{}] })]) {
    await store.writeText(file, bad);
    await assert.rejects(s.confirmCraft(spec), { code: "storage-corrupt" });
    await assert.rejects(s.brief({ projectId }), { code: "storage-corrupt" });
    await assert.rejects(s.exportSnapshot({ projectId }), { code: "storage-corrupt" });
    assert.equal(await store.readText(file), bad);
  }
  await store.saveCraft(projectId, pattern);
  assert.equal((await s.confirmCraft(spec)).sourceKind, "author-hint");
});

test("auto priorities follow strength while manual priorities and unknown chapter ranges are preserved", async t => {
  const { s, projectId, rule } = await setup(t);
  const a = await rule("禁止「旧信」", { fromChapter: 2, toChapter: 4 });
  const b = await rule("手动", { priority: 66 });
  const unknown = await s.check({ projectId, text: "旧信" });
  assert.equal(unknown.stats.blockers, 0);
  assert.match(unknown.violations[0].reason, /章号未知/);
  assert.equal((await s.check({ projectId, text: "旧信", chapter: 3 })).stats.blockers, 1);
  assert.match((await s.brief({ projectId })).markdown, /2 至 4/);
  const change = c => s.saveConstraint({ projectId, constraint: { ...c, strength: "soft" } });
  assert.equal((await change(a)).priority, 20);
  assert.equal((await change(b)).priority, 66);
});
