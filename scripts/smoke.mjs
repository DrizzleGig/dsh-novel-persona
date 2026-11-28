import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PersonaStore } from "../lib/store.mjs";
import { PersonaService } from "../lib/service.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "persona-smoke-"));
const store = new PersonaStore(dir);
await store.init();
const web = {
  async search({ query }) {
    return {
      content: `mock:${query}`,
      sources: [
        { url: "https://example.com/book/1", title: "冷面主角的小说", snippet: "他被人追问时只回了一句：“随你。”然后转身去关窗。" },
        { url: "https://example.com/review/2", title: "冷静型主角书评", snippet: "这个主角越危险越安静，先看出口，再决定说不说话。" },
      ],
    };
  },
};
const service = new PersonaService({ store, ctx: { web } });
const project = await service.createProject({ title: "山月记", genre: "仙侠" });
const saved = await service.saveCard({
  projectId: project.projectId,
  card: { name: "沈砚", role: "protagonist", status: "confirmed", tags: ["temperament.01"], summary: "表面温和，实则极护短。" },
});
await service.saveConstraint({
  projectId: project.projectId,
  constraint: { scope: "book", kind: "taboo", strength: "hard", statement: "主角不杀无辜。" },
});
await service.saveConstraint({
  projectId: project.projectId,
  constraint: { scope: "character", targetId: saved.card.personaId, kind: "speech", strength: "hard", statement: "不向任何人解释自己的恐惧。" },
});
const brief = await service.brief({ projectId: project.projectId });
console.log("BRIEF\n", brief.markdown.slice(0, 500));
const snapshot = await service.exportSnapshot({ projectId: project.projectId });
console.log("SNAPSHOT", snapshot.personaRevision, snapshot.hash.slice(0, 12), snapshot.cards.length);
const imported = await service.importText({
  projectId: project.projectId,
  kind: "reference",
  title: "参考书",
  text: "第1章 雨夜\n沈砚说道：“随你。”\n阿沅问道：“你冷吗？”\n第2章 旧事\n沈砚低声道：“不冷。”",
});
console.log("IMPORT", imported.work.chapterCount, imported.candidates.map((c) => c.name));
const search = await service.discover({ projectId: project.projectId, tags: ["temperament.01"] });
console.log("SEARCH", search.sources.length, search.cached);
const learn = await service.startLearn({ projectId: project.projectId, searchId: search.searchId, tags: ["temperament.01"] });
const job = await service.jobs.wait(learn.jobId, 10000);
console.log("LEARN", job.status, job.result?.patterns?.length, job.result?.degraded);
const craft = await service.listCraft(project.projectId);
console.log("CRAFT", craft.length, craft[0]?.when, craft[0]?.status);
console.log("ROOT", dir);
