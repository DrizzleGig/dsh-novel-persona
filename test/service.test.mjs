import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { PersonaStore } from "../lib/store.mjs";
import { PersonaService } from "../lib/service.mjs";

async function setup() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-service-"));
  const store = new PersonaStore(dir);
  await store.init();
  const service = new PersonaService({ store });
  const project = await service.createProject({ title: "山月记", genre: "仙侠" });
  return { dir, store, service, project };
}

test("create card, save constraint, brief, snapshot", async () => {
  const { service, project } = await setup();
  const { card } = await service.saveCard({
    projectId: project.projectId,
    card: { name: "沈砚", role: "protagonist", status: "confirmed", tags: ["temperament.01"], summary: "表面温和。" },
  });
  await service.saveConstraint({
    projectId: project.projectId,
    constraint: { scope: "book", kind: "taboo", strength: "hard", statement: "主角不杀无辜。" },
  });
  await service.saveConstraint({
    projectId: project.projectId,
    constraint: { scope: "character", targetId: card.personaId, kind: "speech", strength: "hard", statement: "不解释自己的恐惧。" },
  });
  const brief = await service.brief({ projectId: project.projectId });
  assert.match(brief.markdown, /本书铁律/);
  assert.match(brief.markdown, /沈砚/);
  const snapshot = await service.exportSnapshot({ projectId: project.projectId });
  assert.equal(snapshot.cards.length, 1);
  assert.ok(snapshot.hash.length === 64);
  assert.equal((await service.listSnapshots(project.projectId)).length, 1);
});

test("constraint priority and card arc fields are JSON-safe", async () => {
  const { service, project } = await setup();
  const { card } = await service.saveCard({ projectId: project.projectId, card: { name: "沈砚", role: "protagonist" } });
  assert.equal(card.arc.turningChapter, null);
  assert.equal(card.knowledge.revealAtChapter, null);
  const constraint = await service.saveConstraint({
    projectId: project.projectId,
    constraint: { scope: "book", kind: "taboo", strength: "hard", statement: "不杀无辜。" },
  });
  assert.equal(constraint.priority, 100);
  assert.ok(Number.isFinite(constraint.priority));
  const brief = await service.brief({ projectId: project.projectId });
  assert.ok(Number.isFinite(brief.json.bookRules[0].priority));
});

test("stale expectedRevision is rejected and does not overwrite", async () => {
  const { service, project } = await setup();
  const first = await service.saveCard({ projectId: project.projectId, card: { name: "沈砚", role: "protagonist" } });
  const stale = first.card.revision;
  const second = await service.saveCard({ projectId: project.projectId, card: { ...first.card, summary: "第一次" }, expectedRevision: stale });
  await assert.rejects(
    () => service.saveCard({ projectId: project.projectId, card: { ...second.card, summary: "第二次" }, expectedRevision: stale }),
    /revision|conflict/,
  );
  const current = await service.getCard(project.projectId, first.card.personaId);
  assert.equal(current.summary, "第一次");
  assert.ok(current.revision > stale);
});

test("import text stores chapter metadata and candidates, not the full text", async () => {
  const { service, project } = await setup();
  const result = await service.importText({
    projectId: project.projectId,
    kind: "reference",
    title: "参考书",
    text: "第1章 雨夜\n沈砚说道：“随你。”\n阿沅问道：“你冷吗？”\n第2章 旧事\n沈砚低声道：“不冷。”",
  });
  assert.equal(result.work.chapterCount, 2);
  assert.ok(result.work.candidates.some((item) => item.name === "沈砚"));
  assert.ok(result.work.candidates.some((item) => item.name === "阿沅"));
  const raw = await fs.readFile(path.join(service.store.root, "library", "works", result.work.workId, "work.json"), "utf8");
  const stored = JSON.parse(raw);
  assert.ok(stored.chapters.every((chapter) => !("text" in chapter)), "章节索引不应保存正文");
  assert.ok(raw.length < 3000, `work.json 只应有元数据/短证据，实际 ${raw.length}`);
  const deduped = await service.importText({
    projectId: project.projectId,
    title: "参考书",
    text: "第1章 雨夜\n沈砚说道：“随你。”\n阿沅问道：“你冷吗？”\n第2章 旧事\n沈砚低声道：“不冷。”",
  });
  assert.equal(deduped.deduped, true);
});

test("optional source snapshot is written only when setting is on", async () => {
  const { service, project } = await setup();
  const first = await service.importText({ title: "默认不存", text: "第1章\n正文一" });
  assert.equal(first.work.sourceStored, false);
  await assert.rejects(() => fs.stat(path.join(service.store.root, "library", "works", first.work.workId, "source", "source.txt")), /ENOENT/);
  await service.saveSettings({ storeSourceSnapshot: true });
  const second = await service.importText({ title: "保留原文", text: "第1章\n正文二" });
  assert.equal(second.work.sourceStored, true);
  const source = await fs.readFile(path.join(service.store.root, "library", "works", second.work.workId, "source", "source.txt"), "utf8");
  assert.match(source, /正文二/);
});

test("custom tags can be created, listed, attached and deleted", async () => {
  const { service, project } = await setup();
  const tag = await service.saveTag({
    label: "嘴硬心软",
    aliases: ["嘴硬"],
    dimension: "flaw",
    summary: "嘴上不饶人，关键时刻下不了手。",
    markers: ["嘴上拒绝", "暗中帮忙"],
    craft: ["让行动和台词相反"],
    pitfalls: ["只写嘴毒，不写心软"],
  });
  assert.equal(tag.source, "custom");
  assert.ok((await service.listTags({ q: "嘴硬心软" })).some((item) => item.id === tag.id));
  assert.equal((await service.getTag(tag.id)).label, "嘴硬心软");
  const { card } = await service.saveCard({ projectId: project.projectId, card: { name: "阿沅", role: "supporting", tags: [tag.id] } });
  assert.deepEqual(card.tags, [tag.id]);
  card.status = "confirmed";
  await service.saveCard({ projectId: project.projectId, card, expectedRevision: card.revision });
  const brief = await service.brief({ projectId: project.projectId });
  assert.match(brief.markdown, /嘴硬心软/);
  await assert.rejects(service.deleteTag(tag.id), { code: "bad-args" });
  const result = await service.deleteTag(tag.id, { scope: "global" });
  assert.equal(result.ok, true);
  assert.equal(result.removedFromCards, 1);
  const again = await service.deleteTag(tag.id, { scope: "global" });
  assert.equal(again.alreadyDeleted, true);
  assert.equal(again.removedFromCards, 0);
  const after = await service.getCard(project.projectId, card.personaId);
  assert.deepEqual(after.tags, []);
  await assert.rejects(() => service.getTag(tag.id), /不存在/);
});

test("built-in tags cannot be deleted through the custom-tag API", async () => {
  const { service, project } = await setup();
  const { card } = await service.saveCard({ projectId: project.projectId, card: { name: "守灯", role: "protagonist", tags: ["temperament.01"] } });
  await assert.rejects(() => service.deleteTag("temperament.01"), /内置标签不能删除/);
  const after = await service.getCard(project.projectId, card.personaId);
  assert.deepEqual(after.tags, ["temperament.01"]);
});

test("project-scoped tags stay inside their book", async () => {
  const { service, project } = await setup();
  const other = await service.createProject({ title: "另一本书" });
  const local = await service.saveTag({ projectId: project.projectId, label: "本书专用", dimension: "flaw" });
  const global = await service.saveTag({ label: "全局旧标签", dimension: "flaw" });
  assert.equal(local.scope, "project");
  assert.equal(global.scope, "global");
  assert.ok((await service.listTags({ projectId: project.projectId })).some((item) => item.id === local.id));
  assert.ok((await service.listTags({ projectId: project.projectId })).some((item) => item.id === global.id));
  assert.equal((await service.listTags({ projectId: other.projectId })).some((item) => item.id === local.id), false);
  await service.saveCard({ projectId: project.projectId, card: { name: "阿沅", role: "supporting", tags: [local.id] } });
  const deleted = await service.deleteTag(local.id, { projectId: project.projectId });
  assert.equal(deleted.scope, "project");
  assert.equal(deleted.removedFromCards, 1);
});

test("project tag deletion does not touch another book with the same id", async () => {
  const { service, project } = await setup();
  const other = await service.createProject({ title: "同 id 另一本书" });
  const a = await service.saveTag({ id: "custom_shared_1", projectId: project.projectId, label: "共享甲", dimension: "flaw" });
  const b = await service.saveTag({ id: "custom_shared_1", projectId: other.projectId, label: "共享乙", dimension: "flaw" });
  assert.equal(a.id, b.id);
  await service.saveCard({ projectId: project.projectId, card: { name: "甲角色", role: "supporting", tags: [a.id] } });
  await service.saveCard({ projectId: other.projectId, card: { name: "乙角色", role: "supporting", tags: [b.id] } });
  const result = await service.deleteTag(a.id, { projectId: project.projectId, scope: "project" });
  assert.equal(result.scope, "project");
  assert.equal(result.removedFromCards, 1);
  const otherTag = await service.getTag(b.id, other.projectId);
  assert.equal(otherTag.label, "共享乙");
});

test("deleting a missing tag never sweeps card references", async () => {
  const { service, project } = await setup();
  const { card } = await service.saveCard({ projectId: project.projectId, card: { name: "守灯", role: "protagonist", tags: ["temperament.01"] } });
  const result = await service.deleteTag("custom_missing", { projectId: project.projectId, scope: "global" });
  assert.equal(result.alreadyDeleted, true);
  assert.equal(result.removedFromCards, 0);
  const after = await service.getCard(project.projectId, card.personaId);
  assert.deepEqual(after.tags, ["temperament.01"]);
});

test("deleting legacy global tag keeps a book tag with the same id", async () => {
  const { service, project } = await setup();
  const id = "custom_legacy_1";
  await service.store.saveCustomTags([{ id, label: "全局旧", dimension: "flaw" }]);
  await service.store.saveProjectTags(project.projectId, [{ id, label: "本书新", dimension: "flaw" }]);
  await service.saveCard({ projectId: project.projectId, card: { name: "守灯", role: "protagonist", tags: [id] } });
  const result = await service.deleteTag(id, { projectId: project.projectId, scope: "global" });
  assert.equal(result.scope, "global");
  assert.equal(result.removedFromCards, 0);
  const tag = await service.getTag(id, project.projectId);
  assert.equal(tag.scope, "project");
});

test("tag edits preserve hidden fields and concurrent creates do not lose data", async () => {
  const { service } = await setup();
  const tag = await service.saveTag({
    label: "慢热",
    aliases: ["后热"],
    dimension: "temperament",
    summary: "一开始疏离。",
    incompatible: ["temperament.02"],
    synergies: ["temperament.01"],
    archetypes: ["闷骚"],
    markers: ["先观察"],
    craft: ["用动作写靠近"],
    pitfalls: ["写成冷漠"],
  });
  const edited = await service.saveTag({ id: tag.id, label: "慢热型", summary: "一开始疏离，熟了黏人。" });
  assert.equal(edited.label, "慢热型");
  assert.deepEqual(edited.aliases, ["后热"]);
  assert.deepEqual(edited.incompatible, ["temperament.02"]);
  assert.deepEqual(edited.synergies, ["temperament.01"]);
  assert.deepEqual(edited.archetypes, ["闷骚"]);
  const [a, b] = await Promise.all([
    service.saveTag({ label: "并发甲", dimension: "flaw" }),
    service.saveTag({ label: "并发乙", dimension: "flaw" }),
  ]);
  const custom = await service.store.getCustomTags();
  assert.ok(custom.some((item) => item.id === a.id));
  assert.ok(custom.some((item) => item.id === b.id));
});

test("tag intensity persists and appears in brief", async () => {
  const { service, project } = await setup();
  const { card } = await service.saveCard({
    projectId: project.projectId,
    card: { name: "阿沅", role: "supporting", status: "confirmed", tags: ["temperament.01"], tagIntensity: { "temperament.01": 5 } },
  });
  assert.equal(card.tagIntensity["temperament.01"], 5);
  const brief = await service.brief({ projectId: project.projectId });
  assert.match(brief.markdown, /冷静\(5\)/);
  assert.equal(brief.json.characters[0].tags[0].intensity, 5);
});

test("manual browser sources become a search run; private URLs are blocked", async () => {
  const { service, project } = await setup();
  const search = await service.addManualSearch({
    projectId: project.projectId,
    tags: ["temperament.01"],
    query: "冷静 护短 男主",
    text: "冷静型主角书评 | https://example.com/review/1 | 他越危险越安静。\nhttps://example.com/book/2",
  });
  assert.equal(search.manual, true);
  assert.equal(search.sources.length, 2);
  const { jobId } = await service.startLearn({ projectId: project.projectId, searchId: search.searchId, tags: ["temperament.01"] });
  const job = await service.jobs.wait(jobId, 10000);
  assert.equal(job.status, "succeeded", JSON.stringify(job));
  assert.ok(job.result.patterns.length >= 1);
  await assert.rejects(() => service.fetchUrl({ url: "http://127.0.0.1:1234" }), /内网/);
  await assert.rejects(() => service.fetchUrl({ url: "file:///C:/x" }), /http/);
});

test("fetchUrl uses ctx.web.fetch and extracts title/snippet", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-fetch-"));
  const store = new PersonaStore(dir);
  await store.init();
  const service = new PersonaService({
    store,
    ctx: {
      web: {
        async fetch({ url }) {
          return {
            url,
            statusCode: 200,
            body: { kind: "html", content: "<html><head><title>测试页</title></head><body><p>他越危险越安静。</p></body></html>" },
            truncated: false,
          };
        },
      },
    },
  });
  const page = await service.fetchUrl({ url: "https://example.com/a" });
  assert.equal(page.title, "测试页");
  assert.match(page.snippet, /越危险越安静/);
});

test("check reports taboo words and quoted hard phrases", async () => {
  const { service, project } = await setup();
  const { card } = await service.saveCard({
    projectId: project.projectId,
    card: { name: "沈砚", role: "protagonist", status: "confirmed", speech: { tabooWords: ["哥"] } },
  });
  await service.saveConstraint({
    projectId: project.projectId,
    constraint: { scope: "character", targetId: card.personaId, kind: "speech", strength: "hard", statement: "禁止说「随你」。" },
  });
  const result = await service.check({ projectId: project.projectId, text: "他喊了一声哥，然后说「随你」。" });
  assert.ok(result.violations.length >= 2);
  assert.ok(result.violations.some((item) => item.quote === "哥"));
  assert.ok(result.violations.some((item) => item.quote === "随你"));
});

test("import folder plan and batch import", async () => {
  const { service, project, dir } = await setup();
  const folder = path.join(dir, "books");
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, "a.txt"), "第1章\n沈砚说道：“走。”", "utf8");
  await fs.writeFile(path.join(folder, "b.md"), "# 标题\n阿沅问道：“谁？”", "utf8");
  await fs.writeFile(path.join(folder, "bad.bin"), "x", "utf8");
  const plan = await service.scanFolder({ path: folder });
  assert.equal(plan.files.length, 2);
  const { jobId } = await service.startFolderImport({ projectId: project.projectId, path: folder, planId: plan.planId, kind: "reference" });
  const job = await service.jobs.wait(jobId, 10000);
  assert.equal(job.status, "succeeded");
  assert.equal(job.result.imported.length, 2);
  assert.equal(job.result.failed.length, 0);
});

test("only .dsh-novel-persona is written", async () => {
  const { service, project, dir } = await setup();
  const characterDir = path.join(dir, ".dsh-novel-character");
  await fs.mkdir(characterDir, { recursive: true });
  await fs.writeFile(path.join(characterDir, "card.json"), "{\"keep\":true}", "utf8");
  const before = createHash("sha256").update(await fs.readFile(path.join(characterDir, "card.json"))).digest("hex");
  await service.saveCard({ projectId: project.projectId, card: { name: "沈砚", role: "protagonist" } });
  await service.importText({ projectId: project.projectId, title: "参考", text: "第1章\n正文" });
  await service.exportSnapshot({ projectId: project.projectId });
  const after = createHash("sha256").update(await fs.readFile(path.join(characterDir, "card.json"))).digest("hex");
  assert.equal(before, after);
});
