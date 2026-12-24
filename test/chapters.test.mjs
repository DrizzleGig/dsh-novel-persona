import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { PersonaService } from "../lib/service.mjs";
import { PersonaStore } from "../lib/store.mjs";

async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-chapters-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = await new PersonaStore(dir).init();
  const s = new PersonaService({ store });
  const { projectId } = await s.createProject({ title: "试验" });
  const card = async (name, extra) => (await s.saveCard({ projectId, card: { name, status: "confirmed", ...extra } })).card;
  const rule = (statement, extra) => s.saveConstraint({ projectId, constraint: { statement, ...extra } });
  return { s, store, dir, projectId, card, rule };
}

const text = "开头不应保存的正文。小遥终于得知了密信下落。林遥开始信任沈砚。林遥改口叫沈砚“先生”。";
async function fixture(t) {
  const ctx = await setup(t);
  const person = await ctx.card("林遥", { aliases: ["小遥"], speech: { tabooWords: ["少爷"] },
    knowledge: { doesNotKnow: ["密信下落"], revealAtChapter: 8 },
    relations: [{ targetName: "沈砚", address: "大人", attitude: "警惕", boundary: "不借钱" }] });
  const other = await ctx.card("沈砚");
  const opts = { projectId: ctx.projectId, chapter: 20, text };
  return { ...ctx, opts, person, other, current: () => ctx.store.getCard(ctx.projectId, person.personaId) };
}

test("reader, planned and actual chapters are independent and legacy cards retain their warning", async t => {
  const { s, person, opts } = await fixture(t);
  const legacy = await s.check({ ...opts, chapter: 8 });
  assert.equal(legacy.stats.warnings, 1);
  const timeline = [{ term: "密信下落", readerChapter: 8, plannedChapter: 12, knownChapter: 20, evidence: "秘密引文" },
    { term: "父亲身份", plannedChapter: 19 }];
  await s.saveCard({ ...opts, card: { ...person, knowledge: { timeline } } });
  for (const chapter of [7, 8, 19, 20]) {
    const { markdown, json } = await s.brief({ ...opts, chapter });
    assert.equal(markdown.includes("读者已知"), chapter >= 8 && chapter < 20);
    assert.equal(markdown.includes("已知：密信下落"), chapter === 20);
    assert.equal(markdown.includes("已到揭示章"), chapter >= 19);
    assert.doesNotMatch(JSON.stringify(json), /秘密引文/);
    const result = await s.check({ ...opts, chapter });
    assert.equal(result.stats.blockers, chapter < 20 ? 1 : 0);
    assert.equal(result.stats.warnings, 0);
  }
});

test("invalid timelines fail and older partial updates cannot erase timelines or fabricate history", async t => {
  const { s, person, opts } = await fixture(t);
  const row = { term: "身世", knownChapter: 4 };
  for (const timeline of [[row, row], [{ term: " " }], [{ ...row, knownChapter: -1 }], [{ ...row, evidence: "章".repeat(161) }]]) {
    await assert.rejects(s.saveCard({ ...opts, card: { ...person, knowledge: { timeline } } }), { code: "bad-args" });
  }
  const { card } = await s.saveCard({ ...opts, card: { ...person, knowledge: { timeline: [row] }, chapterLog: [{ id: "bad" }] } });
  const result = await s.saveCard({ ...opts, card: { personaId: card.personaId, revision: card.revision, knowledge: { knows: ["昨日"] } } });
  assert.equal(result.card.knowledge.timeline[0].knownChapter, 4);
  assert.equal(result.card.chapterLog, undefined);
});

test("OOC decisions bind to one occurrence, actor, chapter, text and card revision", async t => {
  const { s, person, other, opts, store } = await fixture(t);
  const args = { ...opts, text: "🌊。林遥说：“少爷。”沈砚说：“少爷。”" };
  const { violations: [a, b] } = await s.check(args);
  assert.deepEqual([a.speakerId, b.speakerId], [person.personaId, other.personaId]);
  assert.equal(b.offset, args.text.lastIndexOf("少爷"));
  assert.notEqual(a.hitId, b.hitId);
  const first = { ...args, hitId: a.hitId, status: "falsePositive", speakerId: other.personaId };
  const reviewed = await s.reviewHit(first);
  assert.equal(reviewed.stats.pending, 1);
  assert.equal(reviewed.stats.warnings, 1);
  await assert.rejects(s.reviewHit(first), { code: "conflict-revision" });
  await s.reviewHit({ ...args, hitId: b.hitId, status: "exception" });
  const restored = await new PersonaService({ store }).check(args);
  assert.equal(restored.stats.dismissed, 2);
  assert.equal(restored.violations[0].review.speakerId, other.personaId);
  const undo = await s.reviewHit({ ...first, status: "pending", expectedReview: restored.violations[0].review.id });
  assert.equal(undo.violations[0].review, null);
  const revise = await s.reviewHit({ ...first, status: "revise" });
  assert.equal(revise.stats.revise, 1);
  assert.equal(revise.stats.warnings, 1);
  for (const changes of [{ chapter: 21 }, { chapter: null }, { text: args.text + " " }]) {
    assert.equal((await s.check({ ...args, ...changes })).stats.pending, 2);
  }
  await s.saveCard({ ...opts, card: { ...person, summary: "修订" } });
  assert.equal((await s.check(args)).stats.pending, 2);
  await assert.rejects(s.reviewHit(first), { code: "conflict-revision" });
});

test("chapter review restores short quotes and adopts three changes independently with historical brief", async t => {
  const { s, opts, person, current, store } = await fixture(t);
  const batch = await s.extractChanges(opts);
  assert.deepEqual(batch.items.map(r => r.kind), ["knowledge", "attitude", "address"]);
  assert.doesNotMatch(JSON.stringify(batch), /开头不应保存的正文/);
  assert.equal((await current()).revision, person.revision);
  assert.deepEqual(await s.extractChanges({ ...opts, mode: "load" }), batch);
  const decide = (i, action = "accept") => s.decideChange({ ...opts, batchId: batch.batchId, changeId: batch.items[i].id, action, after: "伪造" });
  assert.equal((await decide(1, "reject")).batch.items[1].status, "rejected");
  assert.equal((await current()).revision, person.revision);
  await decide(1, "restore");
  for (let i = 0; i < 3; i++) {
    assert.equal((await decide(i)).batch.items[i].status, "accepted");
    await assert.rejects(decide(i), { code: "conflict-revision" });
  }
  const saved = await current();
  assert.equal(saved.chapterLog.length, 3);
  assert.equal(saved.knowledge.timeline[0].knownChapter, 20);
  assert.equal(saved.knowledge.timeline[0].plannedChapter, 8);
  assert.equal(saved.relations[0].boundary, "不借钱");
  assert.equal(saved.relations[0].address, "先生");
  assert.equal(saved.relations[0].attitude, "信任");
  const brief = await s.brief({ ...opts, chapter: 19 });
  assert.match(brief.markdown, /大人/);
  assert.doesNotMatch(JSON.stringify(brief), /先生|开始信任|终于得知/);
  assert.match((await s.brief(opts)).markdown, /先生/);
  assert.equal((await s.extractChanges(opts)).items.length, 0);
  const snapshot = await s.exportSnapshot(opts);
  assert.doesNotMatch(JSON.stringify(snapshot), /chapterLog|终于得知/);
  const files = await fs.readdir(store.dir("projects/" + opts.projectId + "/changes/20"));
  assert.equal(files.length, 1);
});

test("superseded, re-scoped, locked and externally edited cards cannot receive old adoptions", async t => {
  const { s, opts, person, current } = await fixture(t);
  const args = async () => {
    const batch = await s.extractChanges(opts);
    return { ...opts, batchId: batch.batchId, changeId: batch.items[0].id, action: "accept" };
  };
  const old = await args();
  for (const change of [{ text: text + "改" }, { chapter: 8 }, { cast: [person.personaId] }, { projectId: (await s.createProject({ title: "另一本" })).projectId }]) {
    await assert.rejects(s.decideChange({ ...old, ...change }));
  }
  const latest = await args();
  await assert.rejects(s.decideChange(old), { code: "conflict-revision" });
  await s.saveCard({ ...opts, card: { ...person, status: "locked" } });
  await assert.rejects(s.decideChange(latest), { code: "conflict-revision" });
  await assert.rejects(s.decideChange(await args()), { code: "conflict" });
  assert.equal((await current()).chapterLog, undefined);
});

test("local extractor skips ambiguous names, negation and unresolved relationships", async t => {
  const { s, opts, card } = await fixture(t);
  await card("白遥", { aliases: ["小遥"] });
  const result = await s.extractChanges({ ...opts, text: "小遥得知真相。林遥不知道真相。林遥信任陌生人。林遥得知真相？" });
  assert.deepEqual(result.items, []);
});

test("AI runs only for the approved provider and rejects invented quotes, speakers and extra fields", async t => {
  const { s, opts, person, other, current, store } = await fixture(t);
  const model = { provider: "mock", model: "offline" };
  s.agent = { model: { current: () => model } };
  const row = { personaId: person.personaId, evidence: "林遥开始信任沈砚。", kind: "attitude", targetName: "沈砚", after: "信任", before: "伪造", admin: true };
  let calls = 0;
  let response = JSON.stringify({ changes: [row, { ...row, evidence: "林遥信任沈砚。" }, { ...row, after: "投降" },
    { ...row, personaId: other.personaId }, { ...row, kind: "other" }, null] });
  s.llm = { async *stream(input) {
    calls++;
    for (const message of input.messages) assert.equal(message.content[0].type, "text");
    assert.equal(JSON.parse(input.messages[1].content[0].text).text, text);
    assert.doesNotMatch(JSON.stringify(input.messages), /警惕|不借钱/);
    yield { type: "text-delta", text: response };
  } };
  const request = { ...opts, mode: "model", approvedModel: await s.chapterModel() };
  await assert.rejects(s.extractChanges({ ...request, approvedModel: { ...model, model: "wrong" } }), { code: "conflict" });
  assert.equal(calls, 0);
  const batch = await s.extractChanges(request);
  assert.equal(calls, 1);
  assert.equal(batch.items.length, 1);
  assert.equal(batch.items[0].before, "警惕");
  assert.equal(batch.items[0].admin, undefined);
  assert.equal((await current()).revision, person.revision);
  response = "失败时不要保存这段原文";
  await assert.rejects(s.extractChanges(request), { code: "model-failed" });
  assert.equal((await s.extractChanges({ ...opts, mode: "load" })).batchId, batch.batchId);
  await assert.rejects(fs.access(store.dir("logs/model.jsonl")), { code: "ENOENT" });
});

test("late model responses cannot overwrite newer candidates or ignore edits to the character", async t => {
  const { s, opts, person } = await fixture(t);
  const approvedModel = { provider: "mock", model: "slow" };
  s.agent = { model: { current: () => approvedModel } };
  for (const edit of [false, true]) {
    let release, start;
    const started = new Promise(r => { start = r; });
    const wait = new Promise(r => { release = r; });
    s.llm = { async *stream() {
      start();
      await wait;
      yield { type: "text-delta", text: '{"changes":[]}' };
    } };
    const job = s.extractChanges({ ...opts, mode: "model", approvedModel });
    await started;
    if (edit) await s.saveCard({ ...opts, card: { ...person, summary: "有新进展" } });
    else await s.extractChanges(opts);
    release();
    await assert.rejects(job, { code: "conflict-revision" });
    assert.equal((await s.extractChanges({ ...opts, mode: "load" })).items.length, 3);
  }
});

test("accepting a new relation is atomic, hidden before the chapter and guarded against backdating", async t => {
  const { s, opts, current } = await fixture(t);
  const adopt = async (chapter, text) => {
    const input = { ...opts, chapter, text };
    const batch = await s.extractChanges(input);
    return () => s.decideChange({ ...input, batchId: batch.batchId, changeId: batch.items[0].id, action: "accept" });
  };
  const first = await adopt(10, "沈砚开始信任林遥。");
  const results = await Promise.allSettled([first(), first()]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.doesNotMatch((await s.brief({ ...opts, chapter: 9 })).markdown, /信任/);
  assert.match((await s.brief({ ...opts, chapter: 10 })).markdown, /信任/);
  await assert.rejects((await adopt(9, "沈砚开始怀疑林遥。"))(), { code: "conflict" });
  assert.equal((await current()).revision, 1);
});

test("damaged candidates fail closed without modifying the author card", async t => {
  const { s, opts, current, store } = await fixture(t);
  const batch = await s.extractChanges(opts);
  const file = store.dir("projects/" + opts.projectId + "/changes/20/" + batch.key + ".json");
  batch.items[0].after = "不在原文里的新值";
  await fs.writeFile(file, JSON.stringify(batch));
  await assert.rejects(s.decideChange({ ...opts, batchId: batch.batchId, changeId: batch.items[0].id, action: "accept" }),
    { code: "storage-corrupt" });
  assert.equal((await current()).revision, 1);
});
