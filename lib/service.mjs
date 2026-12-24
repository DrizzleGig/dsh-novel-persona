import path from "node:path";
import { fail } from "./core/errors.mjs";
import { newId, sha256 } from "./core/ids.mjs";
import { parseJsonLoose, safeTitle } from "./core/text.mjs";
import {
  newCard,
  newProject,
  normalizeCard,
  ROLE_LABELS,
  TAG_DIMENSIONS,
  touchCard,
} from "./schema.mjs";
import { listTags, normalizeCustomTag, allBuiltinTags } from "./tags.mjs";
import { detectConflicts, prepareConstraint } from "./constraints.mjs";
import { checkDraft } from "./ooc.mjs";
import { atChapter } from "./timeline.mjs";
import { restoreReviews, reviewHit } from "./reviews.mjs";
import { chapterModel, extractChanges, decideChange } from "./changes.mjs";
import { buildBrief } from "./brief.mjs";
import { createSnapshot, diffSnapshots, snapshotHash, verifySnapshot, snapshotWarnings } from "./snapshot.mjs";
import { JobManager } from "./jobs.mjs";
import { discover as discoverWeb, normalizeSource, normalizeUrl } from "./discover.mjs";
import {
  browserSearchEngines,
  captureSearch,
  captureUrl,
  launchBrowser,
  readBrowserSession,
  stopBrowser,
} from "./browser-cdp.mjs";
import { learnFromSearch } from "./learn.mjs";
import { normalizeBatchUrls, runCaptureBatch } from "./capture.mjs";
import { parseFileBuffer, readNovelFile, scanNovelFolder } from "./import/index.mjs";
import { PACKAGE_VERSION } from "./version.mjs";

function guardRevision(current, expected, embedded) {
  for (const revision of [expected, embedded]) {
    if (revision !== undefined && (!["string", "number"].includes(typeof revision) || current.revision !== Number(revision))) {
      fail("conflict-revision", `记录已变更（当前 revision ${current.revision}），请先重新读取并核对。`, { currentRevision: current.revision });
    }
  }
}

function requireBaseline(expected, record) {
  if (expected === undefined && record?.revision === undefined) {
    fail("conflict-revision", "请重新读取记录并传入当前版本，例如 expectedRevision: 2。");
  }
}

/**
 * Shared application service for Host tools and the sidebar Remote.
 * All writes go through PersonaStore (root: .dsh-novel-persona/).
 */
export class PersonaService {
  /**
   * @param {{ store: import("./store.mjs").PersonaStore; ctx?: any; agent?: any; llm?: any }} input
   */
  constructor(input) {
    this.store = input.store;
    this.ctx = input.ctx || null;
    this.agent = input.agent || null;
    this.sessionId = input.sessionId ? String(input.sessionId) : "";
    this.llm = input.llm || input.ctx?.llm || null;
    this.jobs = new JobManager(this.store);
  }

  async status({ summaryOnly = false, projectId } = {}) {
    const projects = await this.store.listProjects();
    const works = await this.store.listWorks();
    const settings = await this.store.getSettings();
    const project = projectId === undefined ? projects[0] || null : projects.find(p => p.projectId === projectId) || null;
    const detailed = project && !summaryOnly;
    const cards = detailed ? await this.store.listCards(project.projectId) : [];
    const constraints = detailed ? await this.store.listConstraints(project.projectId) : [];
    const craft = detailed ? await this.store.listCraft(project.projectId) : [];
    return {
      packageVersion: PACKAGE_VERSION,
      projects,
      project,
      cards,
      constraints,
      craft,
      unassignedWorks: works.filter(w => w.kind === "project" && !projects.some(p => p.projectId === w.projectId)).length,
      works: works.filter(w => w.kind === "reference" || (project && w.projectId === project.projectId)).map((work) => ({
        workId: work.workId,
        projectId: work.projectId,
        sourceStored: work.sourceStored,
        title: work.title,
        chapterCount: work.chapterCount,
        wordCount: work.wordCount,
        kind: work.kind,
        importedAt: work.importedAt,
        candidateCount: (work.candidates || []).length,
      })),
      settings,
      tagCount: (await this.listTags()).length,
      dataRoot: this.store.root,
    };
  }

  // ── projects ────────────────────────────────────────────────────────────

  async listProjects() {
    return this.store.listProjects();
  }

  async createProject(input = {}) {
    const project = newProject(input);
    await this.store.saveProject(project);
    await this.store.appendRevision(project.projectId, { at: project.createdAt, action: "project.create", projectId: project.projectId });
    return project;
  }

  async updateProject(input = {}) {
    return this.store.withProjectLock(input.projectId, () => this.updateProjectUnlocked(input));
  }

  async updateProjectUnlocked(input) {
    const current = await this.store.getProject(input.projectId);
    if (input.expectedRevision !== undefined && Number(current.revision) !== Number(input.expectedRevision)) {
      fail("conflict-revision", `项目已被修改（当前 revision ${current.revision}）。`, { currentRevision: current.revision });
    }
    const next = {
      ...current,
      title: input.title !== undefined ? safeTitle(input.title) : current.title,
      genre: input.genre !== undefined ? String(input.genre).slice(0, 80) : current.genre,
      synopsis: input.synopsis !== undefined ? String(input.synopsis).slice(0, 2000) : current.synopsis,
      status: ["active", "archived"].includes(input.status) ? input.status : current.status,
      revision: (Number(current.revision) || 1) + 1,
      updatedAt: new Date().toISOString(),
    };
    await this.store.saveProject(next);
    await this.store.appendRevision(next.projectId, { at: next.updatedAt, action: "project.update", projectId: next.projectId, revision: next.revision });
    return next;
  }

  async deleteProject(projectId) {
    return this.store.withTagLock(() => this.store.withProjectLock(projectId, () => this.store.deleteProject(projectId)));
  }

  // ── cards ───────────────────────────────────────────────────────────────

  async listCards(projectId) {
    return this.store.listCards(projectId);
  }

  async getCard(projectId, cardId) {
    return this.store.getCard(projectId, cardId);
  }

  async saveCard(input = {}) {
    return this.store.withTagLock(() => this.store.withProjectLock(input.projectId, () => this.saveCardUnlocked(input)));
  }

  async saveCardUnlocked(input = {}, adoption = null) {
    const projectId = input.projectId;
    const project = await this.store.getProject(projectId);
    let current = null;
    if (input.card?.projectId && input.card.projectId !== projectId) fail("bad-args", "人物卡属于其他项目。");
    if (input.card?.personaId) {
      current = await this.store.getCard(projectId, input.card.personaId);
    } else if (input.expectedRevision !== undefined) {
      fail("bad-args", "更新人物卡需要 personaId。");
    }
    if (current) {
      requireBaseline(input.expectedRevision, input.card);
      guardRevision(current, input.expectedRevision, input.card.revision);
    }
    if (current?.status === "locked") {
      if (input.unlock !== true || input.card.status !== "confirmed") fail("conflict", "人物卡已锁定，请先明确解锁。");
      input = { ...input, card: { status: "confirmed" } };
    }
    let card;
    if (current) {
      const knowledge = { ...current.knowledge, ...input.card.knowledge };
      card = normalizeCard({ ...current, ...input.card, knowledge, personaId: current.personaId, projectId, createdAt: current.createdAt });
      card.revision = (Number(current.revision) || 1) + 1;
    } else {
      card = newCard({ projectId, name: input.card?.name || input.name, role: input.card?.role || input.role });
      card = normalizeCard({ ...card, ...(input.card || {}), personaId: card.personaId, projectId });
      card.revision = 1;
    }
    delete card.chapterLog;
    if (current?.chapterLog || adoption) card.chapterLog = [...(current?.chapterLog || [])];
    if (adoption) card.chapterLog.push({ ...adoption, revision: card.revision });
    const tagIds = new Set((await this.listTags({ projectId })).map(t => t.id));
    for (const id of card.tags) {
      if (!tagIds.has(id) && !current?.tags?.includes(id)) fail("not-found", `标签已删除或不属于本书：${id}`);
      if (!current?.tags?.includes(id)) {
        for (const pid of [projectId, ""]) {
          if (await this.store.readJson(this.tagCleanupFile(pid, id), null, Boolean)) fail("conflict", "标签正在删除，请先重试删除。");
        }
      }
    }
    await this.store.saveCard(projectId, card);
    await this.store.appendRevision(projectId, { at: card.updatedAt, action: current ? "card.update" : "card.create", projectId, personaId: card.personaId, revision: card.revision });
    return { card, projectRevision: project.revision };
  }

  async deleteCard(projectId, cardId, expectedRevision) {
    return this.store.withProjectLock(projectId, async () => {
      await this.store.getProject(projectId);
      const card = await this.store.getCard(projectId, cardId);
      requireBaseline(expectedRevision);
      guardRevision(card, expectedRevision);
      if (card.status === "locked") fail("conflict", "人物卡已锁定，请先解锁再删除。");
      return this.store.deleteCard(projectId, cardId);
    });
  }

  // ── constraints ─────────────────────────────────────────────────────────

  async listConstraints(projectId) {
    return this.store.listConstraints(projectId);
  }

  async saveConstraint(input = {}) {
    return this.store.withProjectLock(input.projectId, () => this.saveConstraintUnlocked(input));
  }

  async saveConstraintUnlocked(input) {
    const projectId = input.projectId;
    await this.store.getProject(projectId);
    if (input.constraint?.projectId && input.constraint.projectId !== projectId) fail("bad-args", "约束属于其他项目。");
    let current = null;
    if (input.constraint?.constraintId) {
      current = (await this.store.listConstraints(projectId)).find((item) => item.constraintId === input.constraint.constraintId) || null;
      if (!current) fail("not-found", "约束已删除或不属于本项目。");
      requireBaseline(input.expectedRevision, input.constraint);
      guardRevision(current, input.expectedRevision, input.constraint.revision);
    } else if (input.expectedRevision !== undefined) {
      fail("bad-args", "更新约束需要 constraintId。");
    }
    const raw = { ...current, ...input.constraint, projectId, constraintId: current?.constraintId || newId("k") };
    // Old rows have no provenance for these fields. Keep their explicit values.
    for (const field of ["level", "priority"]) {
      const auto = field + "Auto";
      raw[auto] = input.constraint?.[field] === undefined
        ? !current || current[auto] === true
        : current?.[auto] === true && input.constraint[field] === current[field];
      if (raw[auto]) delete raw[field];
    }
    const constraint = prepareConstraint(raw, { current, expectedRevision: input.expectedRevision });
    if (constraint.scope === "book") {
      if (constraint.targetId) fail("bad-args", "全书约束不能同时指定角色。");
    } else if (constraint.status === "active") {
      if (!constraint.targetId) fail("bad-args", "请指定本书的目标角色，或选择本书铁律。");
      const target = await this.store.getCard(projectId, constraint.targetId);
      if (target.projectId !== projectId || target.personaId !== constraint.targetId) fail("bad-args", "约束目标不属于本书。");
    }
    await this.store.saveConstraint(projectId, constraint);
    await this.store.appendRevision(projectId, { at: constraint.updatedAt, action: current ? "constraint.update" : "constraint.create", projectId, constraintId: constraint.constraintId, revision: constraint.revision });
    return constraint;
  }

  async deleteConstraint(projectId, constraintId, expectedRevision) {
    return this.store.withProjectLock(projectId, async () => {
      await this.store.getProject(projectId);
      const current = (await this.store.listConstraints(projectId)).find(c => c.constraintId === constraintId);
      if (!current) fail("not-found", "约束不存在。");
      requireBaseline(expectedRevision);
      guardRevision(current, expectedRevision);
      return this.store.deleteConstraint(projectId, constraintId);
    });
  }

  async conflicts(projectId) {
    await this.store.getProject(projectId);
    const cards = await this.store.listCards(projectId);
    const constraints = await this.store.listConstraints(projectId);
    return detectConflicts({ cards: cards.map(card => atChapter(card, null)), constraints, tags: await this.listTags({ projectId }) });
  }

  // ── craft ───────────────────────────────────────────────────────────────

  async listCraft(projectId) {
    return this.store.listCraft(projectId);
  }

  async confirmCraft(input = {}) {
    return this.store.withProjectLock(input.projectId, () => this.confirmCraftUnlocked(input));
  }

  async confirmCraftUnlocked(input) {
    const projectId = input.projectId;
    await this.store.getProject(projectId);
    if (!["confirmed", "rejected"].includes(input.status)) fail("bad-args", "请明确选择确认或拒绝。");
    const rows = await this.store.listCraft(projectId);
    const current = rows.find((item) => item.patternId === input.patternId);
    if (!current) fail("not-found", `写法候选不存在：${input.patternId}`);
    const { status } = input;
    if (current.status === status) return current;
    if (current.status !== "candidate") fail("conflict-revision", "候选已有决定，请刷新核对。");
    const revision = current.revision || 1;
    guardRevision({ revision }, input.expectedRevision);
    const authorHint = status === "confirmed" && !current.evidence?.length;
    if (authorHint && input.asAuthorHint !== true) fail("bad-args", "缺少证据，只能明确转为作者提示。");
    const next = {
      ...current,
      status,
      revision: revision + 1,
      ...(authorHint ? { sourceKind: "author-hint", license: "", adoptedFrom: current.sourceKind, adoptedAt: new Date().toISOString() } : {}),
      note: input.note !== undefined ? String(input.note).slice(0, 500) : current.note,
      updatedAt: new Date().toISOString(),
    };
    await this.store.saveCraft(projectId, next);
    return next;
  }

  // ── brief / check / snapshot ────────────────────────────────────────────

  async brief(input = {}) {
    const project = await this.store.getProject(input.projectId);
    const cards = await this.store.listCards(input.projectId);
    const constraints = await this.store.listConstraints(input.projectId);
    const craft = await this.store.listCraft(input.projectId);
    const relations = await this.store.listRelations(input.projectId);
    const tagLibrary = await this.listTags({ projectId: input.projectId });
    return buildBrief({
      project,
      cards,
      constraints,
      craft,
      relations,
      tags: tagLibrary,
      chapter: input.chapter,
      cast: input.cast,
      includeDraft: input.includeDraft,
      maxChars: input.maxChars,
    });
  }

  async check(input = {}) {
    await this.store.getProject(input.projectId);
    const text = String(input.text || "");
    if (!text.trim()) fail("bad-args", "要检查的草稿不能为空。");
    const cards = await this.store.listCards(input.projectId);
    const constraints = await this.store.listConstraints(input.projectId);
    const tags = await this.listTags({ projectId: input.projectId });
    const result = checkDraft({ text, cards, constraints, tags, chapter: input.chapter, cast: input.cast, includeDraft: input.includeDraft });
    return restoreReviews(this.store, input.projectId, result);
  }

  async reviewHit(input = {}) { return reviewHit(this, input); }
  async chapterModel() { return chapterModel(this); }
  async extractChanges(input = {}) { return extractChanges(this, input); }
  async decideChange(input = {}) { return decideChange(this, input); }

  async exportSnapshot(input = {}) {
    return this.store.withProjectLock(input.projectId, () => this.exportSnapshotUnlocked(input, false));
  }

  async previewSnapshot(input = {}) {
    return this.store.withProjectLock(input.projectId, () => this.exportSnapshotUnlocked(input, true));
  }

  async exportSnapshotUnlocked(input, preview) {
    const project = await this.store.getProject(input.projectId);
    await this.listTags({ projectId: input.projectId });
    const cards = await this.store.listCards(input.projectId);
    const constraints = await this.store.listConstraints(input.projectId);
    const craft = await this.store.listCraft(input.projectId);
    const relations = await this.store.listRelations(input.projectId);
    const source = { project, cards, constraints, craft, relations, includeDraft: input.includeDraft };
    const snapshot = createSnapshot(source);
    verifySnapshot(snapshot);
    // A preview binds the payload and version, independent of wall-clock export time.
    if (preview) return {
      snapshotId: snapshot.snapshotId, warnings: snapshotWarnings(source, snapshot),
      cards: snapshot.cards.length, constraints: snapshot.constraints.length, craft: snapshot.craft.length,
    };
    if (input.expectedSnapshotId !== undefined && input.expectedSnapshotId !== snapshot.snapshotId) {
      fail("conflict-revision", "快照内容已变，请重新预览。");
    }
    // Reuse the original export time and hash for consumers comparing full files.
    const existing = await this.store.findSnapshot(input.projectId, snapshot.snapshotId);
    if (existing !== null) {
      verifySnapshot(existing);
      if (existing.hash !== snapshotHash({ ...snapshot, createdAt: existing.createdAt })) {
        fail("snapshot-invalid", "同名快照与当前内容不一致，已保留原文件。");
      }
      return existing;
    }
    await this.store.saveSnapshot(input.projectId, snapshot);
    return snapshot;
  }

  async listSnapshots(projectId) {
    return this.store.listSnapshots(projectId);
  }

  async diffSnapshots(projectId, aId, bId) {
    const rows = await this.store.listSnapshots(projectId);
    const a = rows.find((item) => item.snapshotId === aId);
    const b = rows.find((item) => item.snapshotId === bId);
    if (!a || !b) fail("not-found", "快照不存在。");
    verifySnapshot(a);
    verifySnapshot(b);
    return diffSnapshots(a, b);
  }

  // ── tags ────────────────────────────────────────────────────────────────

  async listTags(options = {}) {
    const builtin = listTags(options);
    const dimension = options.dimension && TAG_DIMENSIONS.includes(options.dimension) ? options.dimension : "";
    const q = String(options.q || "").trim().toLowerCase();
    const projectId = options.projectId ? String(options.projectId) : "";
    const globalTags = await this.store.getCustomTags();
    const projectTags = projectId ? await this.store.getProjectTags(projectId) : [];
    const seen = new Set([...builtin.map((tag) => tag.id), ...projectTags.map((tag) => tag.id)]);
    const custom = [
      ...projectTags.map((tag) => ({ ...tag, source: "custom", scope: "project" })),
      ...globalTags
        .filter((tag) => !seen.has(tag.id))
        .map((tag) => ({ ...tag, source: "custom", scope: "global" })),
    ].filter((tag) => {
      if (dimension && tag.dimension !== dimension) return false;
      if (!q) return true;
      return [tag.label, tag.summary, ...(tag.aliases || []), ...(tag.markers || [])].join(" ").toLowerCase().includes(q);
    });
    return [...builtin, ...custom];
  }

  async getTag(tagId, projectId = "") {
    const builtin = allBuiltinTags().find((tag) => tag.id === tagId);
    if (builtin) return builtin;
    const global = (await this.store.getCustomTags()).find((tag) => tag.id === tagId);
    if (projectId) {
      const project = (await this.store.getProjectTags(projectId)).find((tag) => tag.id === tagId);
      if (project) return { ...project, source: "custom", scope: "project" };
    }
    if (global) return { ...global, source: "custom", scope: "global" };
    fail("not-found", `标签不存在：${tagId}`);
  }

  async globalTagUsage(tagId) {
    const projects = await this.store.listProjects();
    let books = 0, cards = 0;
    for (const { projectId } of projects) {
      if ((await this.store.getProjectTags(projectId)).some(t => t.id === tagId)) continue;
      const count = (await this.store.listCards(projectId)).filter(c => c.tags?.includes(tagId)).length;
      if (count) books++;
      cards += count;
    }
    return { books, cards, total: projects.length };
  }

  async saveTag(input = {}) {
    if (input.scope && !["project", "global"].includes(input.scope)) fail("bad-args", "标签范围无效。");
    const requestedScope = input.scope === "project" || input.scope === "global" ? input.scope : "";
    const projectId = requestedScope === "global" ? "" : (input.projectId ? String(input.projectId) : "");
    if (requestedScope === "project" && !projectId) fail("bad-args", "本书标签需要 projectId。");
    return this.store.withTagLock(async () => {
      if (projectId) await this.store.getProject(projectId);
      const custom = projectId ? await this.store.getProjectTags(projectId) : await this.store.getCustomTags();
      const existing = input?.id ? custom.find((item) => item.id === input.id) : null;
      if (existing && input.expectedVersion !== undefined && input.expectedVersion !== (existing.version || 1)) {
        fail("conflict-revision", "标签已更新，请刷新后重新核对。");
      }
      if (!existing && input.expectedVersion !== undefined) fail("not-found", "标签已删除。");
      const merged = existing
        ? {
            ...existing,
            ...input,
            aliases: input.aliases !== undefined ? input.aliases : existing.aliases,
            incompatible: input.incompatible !== undefined ? input.incompatible : existing.incompatible,
            synergies: input.synergies !== undefined ? input.synergies : existing.synergies,
            archetypes: input.archetypes !== undefined ? input.archetypes : existing.archetypes,
            markers: input.markers !== undefined ? input.markers : existing.markers,
            craft: input.craft !== undefined ? input.craft : existing.craft,
            pitfalls: input.pitfalls !== undefined ? input.pitfalls : existing.pitfalls,
          }
        : input;
      const tag = normalizeCustomTag(merged, "custom");
      if (await this.store.readJson(this.tagCleanupFile(projectId, tag.id), null, Boolean)) {
        fail("conflict", "标签删除尚未完成，请先重试删除。");
      }
      if (allBuiltinTags().some((item) => item.id === tag.id)) {
        fail("conflict", "不能覆盖内置标签；请换一个 id。");
      }
      if (projectId && (await this.store.getCustomTags()).some((item) => item.id === tag.id)) {
        fail("conflict", "本书标签不能与全局自定义标签同 id；请换一个 id。");
      }
      if (!projectId && input.id) {
        for (const project of await this.store.listProjects()) {
          if ((await this.store.getProjectTags(project.projectId)).some((item) => item.id === tag.id)) {
            fail("conflict", "全局标签不能与任何本书标签同 id；请换一个 id。");
          }
        }
      }
      const index = custom.findIndex((item) => item.id === tag.id);
      if (index >= 0) {
        tag.version = Math.max(1, Number(custom[index].version) || 1) + 1;
        tag.createdAt = custom[index].createdAt || new Date().toISOString();
        custom[index] = tag;
      } else {
        tag.createdAt = new Date().toISOString();
        custom.push(tag);
      }
      if (projectId) await this.store.saveProjectTags(projectId, custom);
      else await this.store.saveCustomTags(custom);
      return { ...tag, source: "custom", scope: projectId ? "project" : "global" };
    });
  }

  tagCleanupFile(projectId, id) {
    return ".tmp/delete-tag-" + sha256(JSON.stringify([projectId, id])) + ".json";
  }

  async deleteTag(tagId, options = {}) {
    if (options.scope && !["project", "global"].includes(options.scope)) fail("bad-args", "标签范围无效。");
    const id = String(tagId || "").trim();
    const pid = options.scope === "global" ? "" : String(options.projectId || "");
    const scope = pid ? "project" : "global";
    if (!id || (options.scope === "project" && !pid)) fail("bad-args", "请指定标签和所属项目。");
    if (allBuiltinTags().some(tag => tag.id === id)) fail("conflict", "内置标签不能删除；只能删除自定义标签。");
    if (!pid && options.scope !== "global") fail("bad-args", "删除全局标签需要明确传入 scope=global。");

    // Tag lock always precedes project locks, just as it does in saveCard.
    // Leave the tag definition in place until every targeted card is clean.
    return this.store.withTagLock(async () => {
      if (pid) await this.store.getProject(pid);
      const tags = pid ? await this.store.getProjectTags(pid) : await this.store.getCustomTags();
      const tag = tags.find(t => t.id === id);
      const file = this.tagCleanupFile(pid, id);
      let plan = await this.store.readJson(file, null, r => r?.id === id && r.pid === pid && Array.isArray(r.targets));
      if (!tag) {
        if (plan) await this.store.remove(file);
        return { ok: true, removedFromCards: 0, alreadyDeleted: true, scope };
      }
      if (options.expectedVersion !== undefined && options.expectedVersion !== (tag.version || 1)) {
        fail("conflict-revision", "标签已更新，请刷新后重新核对。");
      }
      if (!plan) {
        const targets = [];
        for (const { projectId } of pid ? [{ projectId: pid }] : await this.store.listProjects()) {
          if (!pid && (await this.store.getProjectTags(projectId)).some(t => t.id === id)) continue;
          const cards = (await this.store.listCards(projectId)).filter(c => c.tags?.includes(id));
          if (cards.some(c => c.status === "locked")) fail("conflict", "锁定人物正在使用此标签，请先解锁。");
          if (cards.length) targets.push({ projectId, cards: cards.map(c => c.personaId) });
        }
        plan = { id, pid, targets };
        await this.store.writeJson(file, plan);
      }
      let removedFromCards = 0;
      for (const target of plan.targets) {
        const projectId = target.projectId;
        if (pid && pid !== projectId) fail("storage-corrupt", "删除记录与项目不匹配。");
        await this.store.withProjectLock(projectId, async () => {
          if (!pid && (await this.store.getProjectTags(projectId)).some(t => t.id === id)) return;
          for (const card of await this.store.listCards(projectId)) {
            if (!target.cards.includes(card.personaId) || !card.tags?.includes(id)) continue;
            if (card.status === "locked") fail("conflict", "请先解锁使用此标签的人物。");
            card.tags = card.tags.filter(value => value !== id);
            if (card.tagIntensity) delete card.tagIntensity[id];
            await this.store.saveCard(projectId, touchCard(card));
            removedFromCards++;
          }
        });
      }
      const rest = tags.filter(t => t.id !== id);
      if (pid) await this.store.saveProjectTags(pid, rest);
      else await this.store.saveCustomTags(rest);
      await this.store.remove(file);
      return { ok: true, removedFromCards, alreadyDeleted: false, scope };
    });
  }

  // ── import ──────────────────────────────────────────────────────────────

  async importText(input = {}) {
    const text = String(input.text || "");
    if (!text.trim()) fail("empty-text", "正文是空的。");
    const title = safeTitle(input.title || "未命名作品");
    const { splitChapters } = await import("./import/text.mjs");
    const chapters = splitChapters(text);
    return this.saveImportedWork({
      projectId: input.projectId,
      kind: input.kind,
      retainOnRepeat: input.retainOnRepeat,
      title,
      format: "txt",
      encoding: "utf-8",
      hash: sha256(Buffer.from(text, "utf8")),
      bytes: Buffer.byteLength(text, "utf8"),
      chapters,
      sourcePkg: input.sourcePkg || "paste",
    });
  }

  async importFile(input = {}) {
    const parsed = parseFileBuffer({
      buffer: input.buffer,
      fileName: input.fileName,
      encoding: input.encoding || "auto",
    });
    return this.saveImportedWork({
      projectId: input.projectId,
      kind: input.kind,
      retainOnRepeat: input.retainOnRepeat,
      commit: input.commit,
      title: input.title ? safeTitle(input.title) : parsed.title,
      format: parsed.format,
      encoding: parsed.encoding,
      hash: parsed.hash,
      bytes: parsed.bytes,
      chapters: parsed.chapters,
      sourcePkg: input.sourcePkg || "upload",
    });
  }

  async importPath(input = {}) {
    const file = await readNovelFile(this.importLocation(input.path), input.fingerprint);
    return this.importFile({
      retainOnRepeat: input.retainOnRepeat,
      commit: input.commit,
      projectId: input.projectId,
      kind: input.kind,
      title: input.title,
      encoding: input.encoding,
      buffer: file.buffer,
      fileName: file.fileName,
      sourcePkg: "path",
    });
  }

  importLocation(file) {
    if (!String(file || "").trim()) fail("bad-args", "请选择文件或目录。");
    return path.resolve(this.store.workspace, file);
  }

  async scanFolder(input = {}) {
    return scanNovelFolder(this.importLocation(input.path), {
      recursive: input.recursive,
      maxFiles: input.maxFiles,
      maxBytes: input.maxBytes,
      maxDepth: input.maxDepth,
    });
  }

  async startFolderImport(input = {}) {
    await this.verifyImportTarget(input);
    const plan = await this.scanFolder(input);
    if (input.planId !== plan.planId) fail("conflict", "缺少有效扫描记录，或目录内容和范围已改变。请重新扫描并核对清单。");
    if (!plan.files.length) fail("not-found", "文件夹里没有可导入的小说文件。");
    const job = await this.jobs.start(
      { kind: "import-folder", projectId: input.projectId, title: `导入 ${plan.files.length} 个文件` },
      async ({ progress, signal, commit }) => {
        const imported = [];
        const failed = [];
        for (let index = 0; index < plan.files.length; index += 1) {
          if (signal.aborted) break;
          const file = plan.files[index];
          await progress(Math.round((index / plan.files.length) * 100), file.relative, "");
          try {
            const result = await this.importPath({
              projectId: input.projectId,
              kind: input.kind,
              path: file.path,
              fingerprint: file.fingerprint,
              commit,
              encoding: input.encoding,
            });
            imported.push({ path: file.relative, workId: result.work.workId, title: result.work.title,
              candidates: result.candidates.length, deduped: result.deduped, sourceStored: result.work.sourceStored });
          } catch (error) {
            signal.throwIfAborted();
            if (error.code === "storage-corrupt") throw error;
            failed.push({ path: file.relative, error: String(error?.message ?? error) });
          }
        }
        await progress(100, "完成", `成功 ${imported.length}，失败 ${failed.length}`);
        return { imported, failed, skipped: plan.skipped };
      },
    );
    return { jobId: job.jobId, plan };
  }

  async verifyImportTarget({ kind = "reference", projectId }) {
    if (kind === "reference") return;
    if (kind !== "project" || !projectId) fail("bad-args", "项目稿需要指定有效项目。");
    await this.store.getProject(projectId);
  }

  async saveImportedWork(input) {
    const kind = input.kind ?? "reference";
    const projectId = kind === "project" ? input.projectId : "";
    await this.verifyImportTarget({ kind, projectId });
    return this.store.withLibraryLock(() => {
      const persist = async () => {
        await this.verifyImportTarget({ kind, projectId });
        return this.saveImportedWorkUnlocked({ ...input, kind, projectId });
      };
      const write = () => input.commit ? input.commit(persist) : persist();
      return projectId ? this.store.withProjectLock(projectId, write) : write();
    });
  }

  async saveImportedWorkUnlocked(input) {
    const hash = input.hash || sha256(String(input.title || ""));
    const works = await this.store.listWorks();
    const existing = works.find(work => work.hash === hash && work.kind === input.kind &&
      (work.kind === "reference" || work.projectId === input.projectId));
    const settings = await this.store.getSettings();
    if (existing) {
      const canRetain = !existing.sourceStored && settings.storeSourceSnapshot === true;
      if (!canRetain || input.retainOnRepeat !== true) {
        return { work: existing, candidates: existing.candidates || [], deduped: true, canRetain };
      }
    }
    const chapters = input.chapters || [];
    if (!chapters.length) fail("empty-text", "没有解析出章节。");
    const candidates = extractCandidates(chapters);
    const workId = existing?.workId || newId("w");
    const now = new Date().toISOString();
    let sourceStored = false;
    if (settings.storeSourceSnapshot) {
      const sourceText = chapters.map((chapter) => `# ${chapter.title}\n\n${chapter.text}`).join("\n\n");
      await this.store.writeText(path.join("library", "works", workId, "source", "source.txt"), sourceText);
      sourceStored = true;
    }
    if (existing) {
      const work = { ...existing, sourceStored, updatedAt: now };
      await this.store.saveWork(work);
      return { work, candidates: existing.candidates || [], deduped: true, retained: true };
    }
    const work = {
      schemaVersion: 1,
      workId,
      projectId: input.projectId ? String(input.projectId) : "",
      kind: input.kind === "project" ? "project" : "reference",
      title: safeTitle(input.title || chapters[0]?.title || "未命名作品"),
      format: input.format || "txt",
      encoding: input.encoding || "utf-8",
      hash,
      bytes: Number(input.bytes) || 0,
      chapterCount: chapters.length,
      wordCount: chapters.reduce((sum, chapter) => sum + (Number(chapter.wordCount) || 0), 0),
      chapters: chapters.map((chapter) => ({
        index: chapter.index,
        title: String(chapter.title || "").slice(0, 120),
        wordCount: Number(chapter.wordCount) || 0,
        hash: sha256(String(chapter.text || "")),
      })),
      candidates,
      sourceStored,
      sourcePkg: input.sourcePkg || "upload",
      importedAt: now,
      updatedAt: now,
    };
    await this.store.saveWork(work);
    return { work, candidates, deduped: false };
  }

  async listWorks(projectId) {
    const works = await this.store.listWorks();
    if (projectId === undefined) return works;
    if (projectId) await this.store.getProject(projectId);
    return works.filter(w => w.kind === "reference" || (projectId && w.projectId === projectId));
  }

  async listSearches(projectId) {
    const files = await this.store.listJsonFiles("search");
    const rows = [];
    for (const file of files) {
      const value = await this.store.readJson(file, null);
      if (!value) continue;
      if (projectId && value.projectId !== projectId) continue;
      rows.push(value);
    }
    return rows.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }

  async getSearch(searchId) {
    return this.store.getSearch(searchId);
  }

  // ── discovery / learning ────────────────────────────────────────────────

  async discover(input = {}) {
    const settings = await this.store.getSettings();
    if (!settings.allowWebSearch) fail("web-unavailable", "联网检索已在设置里关闭。");
    const project = input.projectId ? await this.store.getProject(input.projectId) : null;
    const tagObjects = await Promise.all((input.tags || []).map((id) => this.getTag(String(id), input.projectId || "")));
    let result;
    try {
      result = await discoverWeb({
        store: this.store,
        web: this.ctx?.web,
        projectId: input.projectId,
        tags: tagObjects,
        query: input.query,
        genre: project?.genre || input.genre || "",
        extra: input.extra,
        maxResults: input.maxResults,
        ttlHours: settings.searchCacheHours,
      });
    } catch (error) {
      if (error?.code === "web-unavailable" || error?.code === "web-failed") throw error;
      fail("web-failed", `联网检索失败：${error?.message ?? error}`);
    }
    return result;
  }

  /**
   * Browser-assisted search: the user opens a search URL in their browser,
   * then pastes results back as "title | url | snippet" lines.
   */
  async addManualSearch(input = {}) {
    const parsed = parseManualSources(input.text, input.sources);
    if (!parsed.sources.length) fail("bad-args", "没有识别到可用的 URL；每行写「标题 | URL | 摘要」或直接写 URL。");
    const search = {
      schemaVersion: 1,
      searchId: newId("sr"),
      projectId: input.projectId ? String(input.projectId) : "",
      tags: (input.tags || []).map(String),
      queries: [String(input.query || "浏览器手动回填").trim()],
      cacheKey: `manual:${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: "ok",
      manual: true,
      sources: parsed.sources,
      skipped: parsed.skipped,
    };
    await this.store.saveSearch(search);
    return search;
  }

  /**
   * Fetch exactly one user-selected public page (no crawling). Used by the
   * browser-assisted flow to turn a pasted URL into a source snippet.
   */
  async fetchUrl(input = {}) {
    const raw = String(input.url || "").trim();
    assertPublicHttpUrl(raw);
    if (!this.ctx?.web?.fetch) fail("web-unavailable", "当前宿主没有挂载网页抓取服务；可以手动粘贴摘要。");
    let page;
    try {
      page = await this.ctx.web.fetch({ url: raw });
    } catch (error) {
      fail("web-failed", `读取网页失败：${error?.message ?? error}`);
    }
    if (!page || Number(page.statusCode) >= 400) fail("web-failed", `网页返回 ${page?.statusCode ?? "未知状态"}。`);
    const finalUrl = normalizeUrl(page.url || raw);
    assertPublicHttpUrl(finalUrl);
    const body = page.body?.content || "";
    const isHtml = page.body?.kind === "html" || /<html|<body|<title/i.test(body);
    const text = isHtml ? htmlToText(body) : String(body);
    const title = isHtml ? (String(body).match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim() : "";
    return {
      url: finalUrl,
      title: decodeEntities(title).slice(0, 200) || finalUrl,
      snippet: text.replace(/\s+/g, " ").trim().slice(0, 600),
      truncated: Boolean(page.truncated),
      statusCode: page.statusCode,
    };
  }

  /**
   * Open a headed browser with a dedicated persistent profile so the user can
   * log in themselves. The plugin stores no passwords; cookies stay in the
   * local browser profile under .dsh-novel-persona/browser/profile.
   */
  async browserLogin(input = {}) {
    const session = await launchBrowser({
      dir: this.store.workspace,
      url: input.url || "https://www.qidian.com",
      headless: false,
    });
    return {
      ...session,
      message: "已打开登录浏览器。请在弹出的窗口里自行登录目标网站；登录后可直接抓取页面。",
    };
  }

  async browserStatus() {
    const session = await readBrowserSession(this.store.workspace);
    return { session, engines: browserSearchEngines() };
  }

  async browserStop() {
    return stopBrowser(this.store.workspace);
  }

  async browserCapture(input = {}) {
    return captureUrl({
      dir: this.store.workspace,
      url: input.url,
      waitMs: input.waitMs,
      headless: input.headless !== false,
    });
  }

  /**
   * Capture a search result page with the login-state browser, then save the
   * candidate links as a manual search run (if projectId is supplied).
   */
  async browserSearch(input = {}) {
    if (!(await this.store.getSettings()).allowWebSearch) fail("web-unavailable", "联网检索已在设置里关闭。");
    const page = await captureSearch({
      dir: this.store.workspace,
      engine: input.engine,
      query: input.query,
      waitMs: input.waitMs,
      headless: input.headless !== false,
    });
    if (page.needsLogin) {
      return { page, search: null, sources: [], needsLogin: true };
    }
    const sources = page.links.map((link) => ({
      url: link.url,
      title: link.title || link.url,
      // Page-level text cannot be attributed to individual outgoing links.
      snippet: String(link.snippet || "").slice(0, 300),
      searchPage: page.searchUrl || page.url || "",
    }));
    let search = null;
    if (input.projectId && sources.length) {
      search = await this.addManualSearch({
        projectId: input.projectId,
        tags: input.tags || [],
        query: `${input.engine || "bing"}: ${input.query || ""}`,
        sources,
        text: "",
      });
    }
    return { page, search, sources };
  }

  /**
   * Start a bounded sequential capture queue. One page at a time; every page is
   * persisted before the next request, so cancellation keeps finished pages.
   */
  async startBrowserCaptureBatch(input = {}) {
    const project = await this.store.getProject(input.projectId);
    const urls = normalizeBatchUrls(input.urls);
    const intervalMs = Number(input.intervalMs) || 2000;
    const job = await this.jobs.start(
      {
        kind: "browser-capture",
        projectId: project.projectId,
        title: input.title ? String(input.title).slice(0, 120) : `批量抓取：${urls.length} 页`,
      },
      async ({ progress, signal, commit }) => runCaptureBatch({
        urls,
        projectId: project.projectId,
        intervalMs,
        signal,
        store: {
          saveCapture: (pid, row) => this.store.withProjectLock(pid, async () => {
            await this.store.getProject(pid);
            return commit(() => this.store.saveCapture(pid, row));
          }),
        },
        onProgress: (value, current, message) => progress(value, current, message),
        capture: (url) => captureUrl({
          dir: this.store.workspace,
          url,
          waitMs: 1800,
          headless: true,
        }),
      }),
    );
    return job;
  }

  async listCaptures(projectId) {
    const rows = await this.store.listCaptures(projectId);
    return rows.map(({ text, ...rest }) => ({ ...rest, textLength: String(text || "").length }));
  }

  async startLearn(input = {}) {
    await this.store.getProject(input.projectId);
    const search = await this.store.getSearch(input.searchId);
    if (search.projectId && search.projectId !== input.projectId) fail("bad-args", "检索记录属于其他项目，请在本书重新检索。");
    const tagObjects = await Promise.all((input.tags || search.tags || []).map((id) => this.getTag(String(id), input.projectId || search.projectId || "")));
    const cards = input.projectId ? await this.store.listCards(input.projectId) : [];
    const job = await this.jobs.start(
      { kind: "shallow-learn", projectId: input.projectId, title: "浅学：人设→写法" },
      async ({ progress, signal, commit }) => {
        await progress(20, "整理来源", `${search.sources?.length || 0} 条来源`);
        const result = await learnFromSearch({
          store: this.store,
          signal,
          commit,
          projectId: input.projectId,
          search,
          tags: tagObjects,
          cards,
          llmJson: typeof this.llmJson === "function" ? this.llmJson.bind(this) : null,
        });
        await progress(100, "完成", `${result.patterns.length} 条候选`);
        return result;
      },
    );
    return { jobId: job.jobId };
  }

  async llmJson(system, user, signal) {
    signal?.throwIfAborted();
    if (!this.llm?.stream) fail("model-unavailable", "没有可用的模型；请先在 DSH 里选择模型。");
    await this.getSettings();
    const candidates = this.modelCandidates();
    if (!candidates.length) fail("model-unavailable", "没有可用的模型：请先在 DSH 里选择一个模型，或在设置里配置默认模型。");
    let lastError = null;
    for (const selection of candidates) {
      try {
        signal?.throwIfAborted();
        return await this.streamJson(selection, system, user, signal);
      } catch (error) {
        signal?.throwIfAborted();
        lastError = error;
        await this.store.appendJsonl("logs/model.jsonl", {
          at: new Date().toISOString(),
          event: "candidate-failed",
          provider: selection.provider,
          model: selection.model,
          code: error?.code ?? "unknown",
          message: String(error?.message ?? error),
        }).catch(() => undefined);
      }
    }
    throw lastError;
  }

  async streamJson(selection, system, user, signal, privateInput = false) {
    if (!privateInput) await this.store.appendJsonl("logs/model.jsonl", {
      at: new Date().toISOString(),
      event: "start",
      provider: selection.provider,
      model: selection.model,
      sessionId: this.sessionId || null,
    }).catch(() => undefined);
    let text = "";
    let failure = null;
    signal?.throwIfAborted();
    const stream = this.llm.stream({
      ...(signal ? { signal } : {}),
      provider: selection.provider,
      model: selection.model,
      ...(selection.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {}),
      messages: [
        { role: "system", content: [{ type: "text", text: system }] },
        { role: "user", content: [{ type: "text", text: user }] },
      ],
      maxTokens: 4000,
      ...(this.sessionId ? { sessionId: this.sessionId } : {}),
    });
    for await (const chunk of stream) {
      signal?.throwIfAborted();
      if (chunk?.type === "text-delta") text += chunk.text ?? "";
      else if (chunk?.type === "finish") {
        if (chunk.reason?.kind === "error" || chunk.reason?.kind === "aborted") failure = chunk.reason;
      }
    }
    if (failure) {
      if (privateInput) fail("model-failed", "模型调用失败。");
      const detail = failure?.failure ?? failure;
      await this.store.appendJsonl("logs/model.jsonl", {
        at: new Date().toISOString(),
        event: "error",
        provider: selection.provider,
        model: selection.model,
        detail,
        textLength: text.length,
      }).catch(() => undefined);
      fail("model-failed", `模型调用失败：${detail?.code ?? detail?.message ?? "unknown"}`, { failure: detail });
    }
    try {
      return parseJsonLoose(text);
    } catch (error) {
      if (privateInput) fail("model-bad-json", "模型未返回可解析的 JSON。");
      await this.store.appendJsonl("logs/model.jsonl", {
        at: new Date().toISOString(),
        event: "bad-json",
        provider: selection.provider,
        model: selection.model,
        text: text.slice(0, 1000),
      }).catch(() => undefined);
      fail("model-bad-json", `模型没有返回可解析的 JSON：${error?.message ?? error}`);
    }
  }

  /** Ordered model candidates: settings override → session → deployment default. */
  modelCandidates() {
    const out = [];
    const add = (selection) => {
      if (!selection?.provider || !selection?.model) return;
      if (out.some((item) => item.provider === selection.provider && item.model === selection.model)) return;
      out.push({
        provider: String(selection.provider),
        model: String(selection.model),
        ...(selection.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {}),
      });
    };
    add(this._settingsCache?.modelOverride);
    try {
      add(this.agent?.model?.current?.());
    } catch {
      /* ignore */
    }
    try {
      const service = typeof this.ctx?.get === "function" ? this.ctx.get("agentDefaultModel") : this.ctx?.agentDefaultModel;
      add(service?.currentSelection?.());
    } catch {
      /* ignore */
    }
    return out;
  }

  resolveModel() {
    const candidates = this.modelCandidates();
    if (!candidates.length) fail("model-unavailable", "没有可用的模型：请先在 DSH 里选择一个模型，或在设置里配置默认模型。");
    return candidates[0];
  }

  async getSettings() {
    const settings = await this.store.getSettings();
    this._settingsCache = settings;
    return settings;
  }

  async saveSettings(patch) {
    const settings = await this.store.saveSettings(patch);
    this._settingsCache = settings;
    return settings;
  }

  // ── jobs ────────────────────────────────────────────────────────────────

  async jobStatus(jobId, includeDetails = false) {
    return this.jobs.get(jobId, includeDetails);
  }

  async cancelJob(jobId) {
    return this.jobs.cancel(jobId);
  }

  async listJobs(projectId) {
    return this.jobs.list(projectId);
  }
}

/**
 * Parse browser-pasted sources: "title | url | snippet", "title url snippet",
 * or a bare URL per line.
 * @param {string} text
 * @param {any[]} [extraSources]
 */
export function parseManualSources(text, extraSources = []) {
  const out = [];
  const skipped = [];
  const add = (raw) => {
    const source = normalizeSource(raw);
    if (!source) {
      skipped.push(String(raw?.url || raw || "").slice(0, 200));
      return;
    }
    if (out.some((item) => item.url === source.url)) return;
    out.push({ ...source, ...(raw.searchPage ? { searchPage: String(raw.searchPage) } : {}), seen: 1, score: 0, queries: ["manual"] });
  };
  for (const raw of Array.isArray(extraSources) ? extraSources : []) add(raw);
  for (const line of String(text || "").split(/\r?\n/)) {
    const value = line.trim();
    if (!value || value.startsWith("#")) continue;
    if (out.length >= 30) break;
    if (value.includes("|")) {
      const [title, url, ...rest] = value.split("|").map((part) => part.trim());
      add({ title, url, snippet: rest.join(" | ") });
      continue;
    }
    const match = value.match(/https?:\/\/[^\s<>"']+/i);
    if (!match) {
      skipped.push(value.slice(0, 200));
      continue;
    }
    const url = match[0];
    const before = value.slice(0, match.index).trim();
    const after = value.slice((match.index || 0) + url.length).trim();
    add({ title: before || "", url, snippet: after });
  }
  return { sources: out.slice(0, 30), skipped };
}

/** Block obvious SSRF targets; only public http(s) URLs are allowed. */
export function assertPublicHttpUrl(raw) {
  let parsed;
  try {
    parsed = new URL(String(raw || ""));
  } catch {
    fail("bad-args", "URL 不合法。");
  }
  if (!/^https?:$/i.test(parsed.protocol)) fail("bad-args", "只支持 http/https URL。");
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    fail("bad-args", "不允许读取本机/内网 URL。");
  }
  return parsed.toString();
}

function htmlToText(html) {
  const text = String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<head[\s\S]*?<\/head>/gi, "")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(text).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function decodeEntities(text) {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCharCode(parseInt(code, 16)));
}

/**
 * Cheap deterministic candidate extraction for imported text. It is a starting
 * point; the author can add/merge characters manually.
 * @param {{ index: number; title: string; text: string }[]} chapters
 */
export function extractCandidates(chapters) {
  const stop = new Set(["他们", "她们", "我们", "你们", "大家", "众人", "所有人", "有人", "那人", "这人", "对方", "自己", "此时", "然后", "不过", "只是", "如果", "因为", "所以", "这个", "那个", "什么", "低声", "沉声", "冷声", "开口", "点头", "摇头", "说道", "问道", "答道", "笑道"]);
  const map = new Map();
  const re = /([\u4e00-\u9fa5]{2,4}?)(?=说道|问道|答道|笑道|低声|沉声|冷声|开口|点头|摇头|说|道|问|答|笑|看|走|站|坐)/g;
  for (const chapter of chapters) {
    const text = String(chapter.text || "");
    for (const match of text.matchAll(re)) {
      const name = match[1];
      if (stop.has(name) || name.length < 2 || /[说道问答笑看走站坐]$/.test(name)) continue;
      const at = match.index ?? 0;
      const entry = map.get(name) || { name, mentions: 0, firstChapter: chapter.index, aliases: [], evidence: [] };
      entry.mentions += 1;
      if (entry.evidence.length < 2) {
        entry.evidence.push({ chapterIndex: chapter.index, quote: text.slice(Math.max(0, at - 10), Math.min(text.length, at + 30)).replace(/\s+/g, " ").trim() });
      }
      map.set(name, entry);
    }
  }
  return [...map.values()].sort((a, b) => b.mentions - a.mentions).slice(0, 20);
}

export { ROLE_LABELS };
