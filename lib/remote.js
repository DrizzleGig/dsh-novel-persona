/**
 * Host half of the persona sidebar. Every UI call goes through the same
 * PersonaService as the agent tools, so the panel and the agent never disagree.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { SessionId } from "@deepseek-ai/dsh-session";
import { DESCRIPTORS } from "./remote-contract.js";
import { bindRemoteMethods, runRemoteInitializers } from "./typert-bind.js";
import { PersonaStore } from "./store.mjs";
import { PersonaService } from "./service.mjs";
import { REMOTE_INJECT } from "./inject.mjs";
import { assertImportSize, assertSupportedFileName } from "./import/limits.mjs";

const fail = (message) => {
  throw new Error(message);
};

function requireText(options, key, trim = true) {
  const value = options?.[key];
  if (typeof value !== "string" || !value.trim()) fail(`缺少 ${key}`);
  return trim ? value.trim() : value;
}

class PersonaPanelRemote extends TypertRemoteService {
  static inject = REMOTE_INJECT;

  constructor(ctx) {
    super(ctx, "personaPanel");
    runRemoteInitializers(this);
    ctx.typert.register({
      package: "dsh-novel-persona",
      face: "host",
      schemas: [],
      model: { services: [], events: [], objects: [] },
      invocations: DESCRIPTORS,
    });
  }

  agent(id) {
    const agent = this.ctx.agents.get(SessionId(id));
    if (!agent) fail("会话尚未加载或已关闭，请重新打开会话后重试。");
    return agent;
  }

  async dirFor(id) {
    const agent = this.agent(id);
    const dir = await this.ctx.workingDirectory.ensure(agent);
    if (!dir) fail("拿不到当前工作区。");
    await fs.mkdir(path.join(dir, ".dsh-novel-persona"), { recursive: true }).catch(() => undefined);
    return dir;
  }

  async service(id) {
    const dir = await this.dirFor(id);
    const store = new PersonaStore(dir);
    await store.init();
    return new PersonaService({ store, ctx: this.ctx, agent: this.agent(id), sessionId: id });
  }

  async status(id) {
    const service = await this.service(id);
    return service.status();
  }

  async panelSummary(id, options = {}) {
    const service = await this.service(id);
    return service.status({ summaryOnly: true, projectId: options.projectId });
  }

  async listProjects(id) {
    const service = await this.service(id);
    return { projects: await service.listProjects() };
  }

  async createProject(id, options = {}) {
    const service = await this.service(id);
    return { project: await service.createProject(options) };
  }

  async updateProject(id, options = {}) {
    const service = await this.service(id);
    return { project: await service.updateProject(options) };
  }

  async deleteProject(id, options = {}) {
    const service = await this.service(id);
    await service.deleteProject(requireText(options, "projectId"));
    return { ok: true };
  }

  async listCards(id, options = {}) {
    const service = await this.service(id);
    return { cards: await service.listCards(requireText(options, "projectId")) };
  }

  async getCard(id, options = {}) {
    const service = await this.service(id);
    return { card: await service.getCard(requireText(options, "projectId"), requireText(options, "personaId")) };
  }

  async saveCard(id, options = {}) {
    const service = await this.service(id);
    return service.saveCard({
      unlock: options.unlock,
      projectId: requireText(options, "projectId"),
      card: options.card,
      expectedRevision: options.expectedRevision,
    });
  }

  async deleteCard(id, options = {}) {
    const service = await this.service(id);
    await service.deleteCard(requireText(options, "projectId"), requireText(options, "personaId"), options.expectedRevision);
    return { ok: true };
  }

  async listTags(id, options = {}) {
    const service = await this.service(id);
    return { tags: await service.listTags(options) };
  }

  async getTag(id, options = {}) {
    const service = await this.service(id);
    const tag = await service.getTag(requireText(options, "tagId"), options.projectId);
    return options.includeUsage && tag.scope === "global"
      ? { tag, usage: await service.globalTagUsage(tag.id) } : { tag };
  }

  async saveTag(id, options = {}) {
    const service = await this.service(id);
    return { tag: await service.saveTag(options) };
  }

  async deleteTag(id, options = {}) {
    const service = await this.service(id);
    return service.deleteTag(requireText(options, "tagId"), {
      expectedVersion: options.expectedVersion,
      projectId: options.projectId ? String(options.projectId) : "",
      scope: options.scope,
    });
  }

  async listConstraints(id, options = {}) {
    const service = await this.service(id);
    return { constraints: await service.listConstraints(requireText(options, "projectId")) };
  }

  async saveConstraint(id, options = {}) {
    const service = await this.service(id);
    return { constraint: await service.saveConstraint({
      projectId: requireText(options, "projectId"),
      constraint: options.constraint,
      expectedRevision: options.expectedRevision,
    }) };
  }

  async deleteConstraint(id, options = {}) {
    const service = await this.service(id);
    await service.deleteConstraint(requireText(options, "projectId"), requireText(options, "constraintId"), options.expectedRevision);
    return { ok: true };
  }

  async conflicts(id, options = {}) {
    const service = await this.service(id);
    return { conflicts: await service.conflicts(requireText(options, "projectId")) };
  }

  async listCraft(id, options = {}) {
    const service = await this.service(id);
    return { craft: await service.listCraft(requireText(options, "projectId")) };
  }

  async confirmCraft(id, options = {}) {
    const service = await this.service(id);
    return { pattern: await service.confirmCraft({
      projectId: requireText(options, "projectId"),
      patternId: requireText(options, "patternId"),
      status: options.status,
      expectedRevision: options.expectedRevision,
      asAuthorHint: options.asAuthorHint,
      note: options.note,
    }) };
  }

  async brief(id, options = {}) {
    const service = await this.service(id);
    const result = await service.brief({
      projectId: requireText(options, "projectId"),
      chapter: options.chapter,
      cast: options.cast,
      includeDraft: options.includeDraft,
      maxChars: options.maxChars,
    });
    return { ok: true, markdown: result.markdown, json: result.json };
  }

  async reviewHit(id, options = {}) {
    return (await this.service(id)).reviewHit(options);
  }

  async chapterModel(id, options = {}) {
    return (await this.service(id)).chapterModel(options);
  }

  async extractChanges(id, options = {}) {
    return (await this.service(id)).extractChanges(options);
  }

  async decideChange(id, options = {}) {
    return (await this.service(id)).decideChange(options);
  }

  async check(id, options = {}) {
    const service = await this.service(id);
    return service.check({
      projectId: requireText(options, "projectId"),
      text: requireText(options, "text", false),
      cast: options.cast,
      includeDraft: options.includeDraft,
      chapter: options.chapter,
    });
  }

  async previewSnapshot(id, options = {}) {
    return (await this.service(id)).previewSnapshot({
      projectId: requireText(options, "projectId"), includeDraft: Boolean(options.includeDraft),
    });
  }

  async exportSnapshot(id, options = {}) {
    const service = await this.service(id);
    return { snapshot: await service.exportSnapshot({
      expectedSnapshotId: options.expectedSnapshotId,
      projectId: requireText(options, "projectId"),
      includeDraft: Boolean(options.includeDraft),
    }) };
  }

  async listSnapshots(id, options = {}) {
    const service = await this.service(id);
    return { snapshots: await service.listSnapshots(requireText(options, "projectId")) };
  }

  async diffSnapshots(id, options = {}) {
    const service = await this.service(id);
    return service.diffSnapshots(
      requireText(options, "projectId"),
      requireText(options, "a"),
      requireText(options, "b"),
    );
  }

  async importText(id, options = {}) {
    const service = await this.service(id);
    return service.importText({
      retainOnRepeat: options.retainOnRepeat,
      projectId: options.projectId ? String(options.projectId) : "",
      kind: options.kind,
      title: options.title,
      text: requireText(options, "text", false),
      sourcePkg: options.sourcePkg,
    });
  }

  async importFile(id, options = {}) {
    const service = await this.service(id);
    const data = requireText(options, "dataBase64").replace(/^data:[^;]+;base64,/, "");
    const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
    assertImportSize(Math.floor((data.length * 3) / 4) - padding);
    return service.importFile({
      retainOnRepeat: options.retainOnRepeat,
      projectId: options.projectId ? String(options.projectId) : "",
      kind: options.kind,
      title: options.title,
      buffer: Buffer.from(data, "base64"),
      fileName: requireText(options, "fileName"),
      encoding: options.encoding,
      sourcePkg: "upload",
    });
  }

  async importPath(id, options = {}) {
    const service = await this.service(id);
    const filePath = requireText(options, "path");
    const absolute = path.isAbsolute(filePath) ? filePath : path.resolve(await this.dirFor(id), filePath);
    assertSupportedFileName(absolute);
    return service.importPath({
      retainOnRepeat: options.retainOnRepeat,
      projectId: options.projectId ? String(options.projectId) : "",
      kind: options.kind,
      title: options.title,
      path: absolute,
      encoding: options.encoding,
    });
  }

  async scanFolder(id, options = {}) {
    const service = await this.service(id);
    return service.scanFolder({
      path: requireText(options, "path"),
      recursive: options.recursive,
      maxFiles: options.maxFiles,
      maxBytes: options.maxBytes,
      maxDepth: options.maxDepth,
    });
  }

  async startFolderImport(id, options = {}) {
    const service = await this.service(id);
    return service.startFolderImport({
      planId: requireText(options, "planId"),
      maxDepth: options.maxDepth,
      maxBytes: options.maxBytes,
      projectId: options.projectId ? String(options.projectId) : "",
      path: requireText(options, "path"),
      kind: options.kind,
      recursive: options.recursive,
      maxFiles: options.maxFiles,
      encoding: options.encoding,
    });
  }

  async listWorks(id, options = {}) {
    const service = await this.service(id);
    return { works: await service.listWorks(options.projectId || "") };
  }

  async listSearches(id, options = {}) {
    const service = await this.service(id);
    return { searches: await service.listSearches(options.projectId ? String(options.projectId) : "") };
  }

  async discover(id, options = {}) {
    const service = await this.service(id);
    const search = await service.discover({
      projectId: options.projectId ? String(options.projectId) : "",
      tags: Array.isArray(options.tags) ? options.tags.map(String) : [],
      query: options.query,
      extra: options.extra,
      maxResults: options.maxResults,
    });
    return { search };
  }

  async addManualSearch(id, options = {}) {
    const service = await this.service(id);
    return { search: await service.addManualSearch({
      projectId: options.projectId ? String(options.projectId) : "",
      tags: Array.isArray(options.tags) ? options.tags.map(String) : [],
      query: options.query,
      text: options.text,
      sources: options.sources,
    }) };
  }

  async fetchUrl(id, options = {}) {
    const service = await this.service(id);
    return service.fetchUrl({ url: requireText(options, "url") });
  }

  async browserLogin(id, options = {}) {
    const service = await this.service(id);
    return service.browserLogin({ url: options.url ? String(options.url) : undefined });
  }

  async browserStatus(id) {
    const service = await this.service(id);
    return service.browserStatus();
  }

  async browserCapture(id, options = {}) {
    const service = await this.service(id);
    return service.browserCapture({ url: requireText(options, "url"), waitMs: options.waitMs });
  }

  async browserSearch(id, options = {}) {
    const service = await this.service(id);
    return service.browserSearch({
      projectId: options.projectId ? String(options.projectId) : "",
      tags: Array.isArray(options.tags) ? options.tags.map(String) : [],
      engine: requireText(options, "engine"),
      query: requireText(options, "query"),
      waitMs: options.waitMs,
    });
  }

  async browserCaptureBatch(id, options = {}) {
    const service = await this.service(id);
    return service.startBrowserCaptureBatch({
      projectId: requireText(options, "projectId"),
      urls: Array.isArray(options.urls) ? options.urls.map(String) : [],
      intervalMs: options.intervalMs,
      title: options.title,
    });
  }

  async listCaptures(id, options = {}) {
    const service = await this.service(id);
    return { captures: await service.listCaptures(requireText(options, "projectId")) };
  }

  async browserStop(id) {
    const service = await this.service(id);
    return service.browserStop();
  }

  async learn(id, options = {}) {
    const service = await this.service(id);
    return service.startLearn({
      projectId: requireText(options, "projectId"),
      searchId: requireText(options, "searchId"),
      tags: Array.isArray(options.tags) ? options.tags.map(String) : undefined,
    });
  }

  async jobStatus(id, options = {}) {
    const service = await this.service(id);
    return { job: await service.jobStatus(requireText(options, "jobId"), options.includeDetails === true) };
  }

  async cancelJob(id, options = {}) {
    const service = await this.service(id);
    return { job: await service.cancelJob(requireText(options, "jobId")) };
  }

  async listJobs(id, options = {}) {
    const service = await this.service(id);
    return { jobs: await service.listJobs(options.projectId ? String(options.projectId) : "") };
  }

  async getSettings(id) {
    const service = await this.service(id);
    return { settings: await service.getSettings() };
  }

  async saveSettings(id, options = {}) {
    const service = await this.service(id);
    return { settings: await service.saveSettings(options) };
  }
}

bindRemoteMethods(
  PersonaPanelRemote,
  Object.fromEntries(DESCRIPTORS.map((descriptor) => [descriptor.method, "PersonaResult"])),
  (method, name) => Remote(name),
);

export default PersonaPanelRemote;
