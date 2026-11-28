import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PersonaStore } from "../lib/store.mjs";
import { PersonaService } from "../lib/service.mjs";
import { buildQueries, mergeSources, normalizeUrl, rankSources } from "../lib/discover.mjs";
import { validateCandidate } from "../lib/learn.mjs";

async function setup() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-learn-"));
  const store = new PersonaStore(dir);
  await store.init();
  const web = {
    async search({ query }) {
      return {
        content: `mock ${query}`,
        sources: [
          { url: "https://example.com/book/1?utm_source=x", title: "冷静主角小说", snippet: "他被人追问时只回了一句：“随你。”然后转身去关窗。" },
          { url: "https://example.com/book/1", title: "冷静主角小说（重复）", snippet: "他被人追问时只回了一句：“随你。”然后转身去关窗。" },
          { url: "https://example.com/review/2", title: "冷静型主角书评", snippet: "这个主角越危险越安静，先看出口，再决定说不说话。" },
        ],
      };
    },
  };
  const service = new PersonaService({ store, ctx: { web } });
  const project = await service.createProject({ title: "测试书", genre: "仙侠" });
  return { store, service, project };
}

test("query builder uses tags and genre, no manuscript text", () => {
  const queries = buildQueries({ tags: [{ label: "冷静" }, { label: "克制" }], genre: "仙侠" });
  assert.ok(queries.length >= 2 && queries.length <= 3);
  assert.ok(queries.every((query) => query.includes("冷静")));
  assert.ok(queries.some((query) => query.includes("仙侠")));
});

test("query builder accepts a free query with no tags", () => {
  const queries = buildQueries({ query: "冷静 护短 男主" });
  assert.equal(queries.length, 2);
  assert.equal(queries[0], "冷静 护短 男主");
  assert.match(queries[1], /小说/);
  assert.throws(() => buildQueries({}), /至少/);
});

test("normalizeUrl strips trackers and merge dedupes", () => {
  assert.equal(normalizeUrl("https://example.com/a/?utm_source=x&id=1#top"), "https://example.com/a/?id=1");
  const merged = mergeSources([{ query: "q", result: { sources: [{ url: "https://a.com/1", title: "A" }] } }, { query: "q2", result: { sources: [{ url: "https://a.com/1", title: "A" }] } }]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].seen, 2);
});

test("rank prefers tag hits", () => {
  const ranked = rankSources([
    { url: "https://x.com/1", title: "无关", snippet: "", seen: 1 },
    { url: "https://x.com/2", title: "冷静主角", snippet: "冷静", seen: 1 },
  ], [{ label: "冷静" }]);
  assert.match(ranked[0].title, /冷静/);
});

test("discover saves a search run and dedupes sources", async () => {
  const { service, project } = await setup();
  const search = await service.discover({ projectId: project.projectId, tags: ["temperament.01"] });
  assert.equal(search.sources.length, 2);
  assert.ok(search.searchId);
  assert.equal(search.cached, false);
  const again = await service.discover({ projectId: project.projectId, tags: ["temperament.01"] });
  assert.equal(again.cached, true);
});

test("shallow learn produces candidates with evidence; no model falls back", async () => {
  const { service, project } = await setup();
  const search = await service.discover({ projectId: project.projectId, tags: ["temperament.01"] });
  const { jobId } = await service.startLearn({ projectId: project.projectId, searchId: search.searchId, tags: ["temperament.01"] });
  const job = await service.jobs.wait(jobId, 10000);
  assert.equal(job.status, "succeeded", JSON.stringify(job));
  assert.ok(job.result.patterns.length >= 1);
  assert.equal(job.result.degraded !== null, true);
  const craft = await service.listCraft(project.projectId);
  assert.ok(craft.length >= 1);
  assert.ok(craft.every((item) => item.status === "candidate"));
  const second = await service.startLearn({ projectId: project.projectId, searchId: search.searchId, tags: ["temperament.01"] });
  const secondJob = await service.jobs.wait(second.jobId, 10000);
  assert.equal(secondJob.status, "succeeded", JSON.stringify(secondJob));
  assert.ok(secondJob.result, JSON.stringify(secondJob));
  assert.ok(secondJob.result.deduped > 0);
  assert.equal(secondJob.result.patterns.length, 0);
});

test("evidence must be found in the source snippet", () => {
  const source = { url: "https://a.com/1", title: "A", snippet: "他越危险越安静。" };
  const ok = validateCandidate({
    when: "危险时", does: "更安静", sourceUrl: source.url,
    evidence: [{ quote: "越危险越安静" }],
  }, { sources: [source], tags: [], projectId: "p_1" });
  assert.equal(ok.ok, true);
  const bad = validateCandidate({
    when: "危险时", does: "更安静", sourceUrl: source.url,
    evidence: [{ quote: "这句话不在摘要里" }],
  }, { sources: [source], tags: [], projectId: "p_1" });
  assert.equal(bad.ok, false);
});

test("validateCandidate rejects a copied soundsLike", () => {
  const source = { url: "https://a.com/1", title: "A", snippet: "他被人追问时只回了一句：“随你。”然后转身去关窗。" };
  const result = validateCandidate({
    when: "被追问", does: "不解释", sourceUrl: source.url,
    soundsLike: "他被人追问时只回了一句：“随你。”然后转身去关窗。",
    evidence: [{ quote: "他被人追问时只回了一句" }],
  }, { sources: [source], tags: [], projectId: "p_1" });
  assert.equal(result.ok, false);
  assert.match(result.reason, /重合/);
});

test("llmJson consumes text deltas and parses JSON", async () => {
  const { store } = await setup();
  const llm = {
    async *stream() {
      yield { type: "text-delta", text: '{"patterns":[' };
      yield { type: "text-delta", text: '{"when":"x","does":"y"}]}' };
    },
  };
  const service = new PersonaService({
    store,
    llm,
    agent: { model: { current: () => ({ provider: "mock", model: "mock" }) } },
  });
  const value = await service.llmJson("system", "user");
  assert.equal(value.patterns.length, 1);
  assert.equal(value.patterns[0].when, "x");
});

