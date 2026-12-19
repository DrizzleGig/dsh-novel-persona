import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fail } from "./core/errors.mjs";
import { assertId } from "./core/ids.mjs";
import { PACKAGE_VERSION } from "./version.mjs";

import { validProject, validTags, validEntity, validWork } from "./records.mjs";

const ROOT_NAME = ".dsh-novel-persona";

const DEFAULT_SETTINGS = Object.freeze({
  schemaVersion: 1,
  themeId: "auto",
  modelOverride: null,
  taskModels: {},
  storeSourceSnapshot: false,
  allowWebSearch: true,
  dailySearchLimit: 30,
  dailyLearnLimit: 5,
  searchCacheHours: 24,
});

const PROCESS_LOCKS = new Map();
const JSON_IO = new Map();

// A reader holding the destination open can make Windows reject a rename.
// Queue only the read and replacement of the same file, across store instances.
// Domain locks still cover the complete read/modify/write operations.
async function withJsonFile(file, operation) {
  const key = process.platform === "win32" ? file.toLowerCase() : file;
  const previous = JSON_IO.get(key) || Promise.resolve();
  const current = previous.then(operation, operation);
  JSON_IO.set(key, current);
  try {
    return await current;
  } finally {
    if (JSON_IO.get(key) === current) JSON_IO.delete(key);
  }
}

/**
 * File-backed store. Every write stays under <workspace>/.dsh-novel-persona/.
 */
export class PersonaStore {
  /** @param {string} workspaceDir */
  constructor(workspaceDir) {
    if (typeof workspaceDir !== "string" || !workspaceDir.trim()) fail("bad-dir", "工作区目录不能为空。");
    this.workspace = path.resolve(workspaceDir);
    this.root = path.join(this.workspace, ROOT_NAME);
  }

  /** @param {string} [relative] */
  dir(relative = "") {
    return relative ? this.resolveInside(relative) : this.root;
  }

  /**
   * @param {string} relative
   * @returns {string}
   */
  resolveInside(relative) {
    const value = String(relative || "");
    const full = path.resolve(this.root, value);
    if (full !== this.root && !full.startsWith(`${this.root}${path.sep}`)) {
      fail("path-escape", `路径越界：${value}`);
    }
    return full;
  }

  /** @param {string} relative */
  async ensureDir(relative) {
    const full = this.resolveInside(relative);
    await fs.mkdir(full, { recursive: true });
    return full;
  }

  async init() {
    await fs.mkdir(this.root, { recursive: true });
    for (const name of ["projects", "library/works", "jobs", "tag-packs", "logs", "trash", ".tmp"]) {
      await this.ensureDir(name);
    }
    const manifest = await this.readJson("manifest.json", null, row => row?.schemaVersion === 1);
    if (!manifest) {
      await this.writeJson("manifest.json", {
        schemaVersion: 1,
        packageVersion: PACKAGE_VERSION,
        createdAt: new Date().toISOString(),
        projects: [],
      });
    } else if (manifest.packageVersion !== PACKAGE_VERSION) {
      await this.writeJson("manifest.json", { ...manifest, packageVersion: PACKAGE_VERSION });
    }
    // Never interpret a malformed or unreadable file as a fresh installation.
    try {
      await fs.stat(this.resolveInside("settings.json"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await this.withSettingsLock(async () => {
        if (await this.readSettings() === null) await this.writeJson("settings.json", DEFAULT_SETTINGS);
      });
    }
    return this;
  }

  /**
   * @param {string} relative
   * @param {unknown} fallback
   */
  async readJson(relative, fallback = null, validate, required = false) {
    const full = this.resolveInside(relative);
    try {
      const raw = await withJsonFile(full, () => fs.readFile(full, "utf8"));
      const value = JSON.parse(raw);
      if (validate && !validate(value)) throw new Error("数据结构、文件名或归属不符");
      return value;
    } catch (error) {
      if (error?.code === "ENOENT" && !required) return fallback;
      await this.logCorrupt(relative, error);
      if (validate) fail("storage-corrupt", "无法可靠读取 " + relative + "。请先备份并修复该文件，再重试。", { file: relative });
      return fallback;
    }
  }

  /**
   * @param {string} relative
   * @param {unknown} value
   */
  async writeJson(relative, value) {
    const full = this.resolveInside(relative);
    await fs.mkdir(path.dirname(full), { recursive: true });
    const temp = `${full}.${randomUUID().slice(0, 8)}.tmp`;
    await fs.writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    await withJsonFile(full, () => renameWithRetry(temp, full));
    return value;
  }

  /**
   * @param {string} relative
   * @returns {Promise<string[]>}
   */
  async readJsonl(relative) {
    const full = this.resolveInside(relative);
    try {
      const raw = await fs.readFile(full, "utf8");
      return raw.split(/\r?\n/).filter(Boolean);
    } catch (error) {
      if (error?.code === "ENOENT") return [];
      await this.logCorrupt(relative, error);
      return [];
    }
  }

  /**
   * @param {string} relative
   * @param {unknown} value
   */
  async appendJsonl(relative, value) {
    const full = this.resolveInside(relative);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.appendFile(full, `${JSON.stringify(value)}\n`, "utf8");
  }

  /** @param {string} relative */
  async listJsonFiles(relative, strict = false) {
    const dir = this.resolveInside(relative);
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (error?.code === "ENOENT") return [];
      throw error;
    }
    if (strict && entries.some(e => !e.isFile() && !e.name.startsWith(".") && e.name.endsWith(".json"))) {
      fail("storage-corrupt", "记录不是可读取的普通文件，请先核对 " + relative + "。");
    }
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json") && !entry.name.startsWith("."))
      .map((entry) => path.join(relative, entry.name))
      .sort();
  }

  /** @param {string} relative */
  async listDirs(relative) {
    const dir = this.resolveInside(relative);
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (error?.code === "ENOENT") return [];
      throw error;
    }
    return entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith(".")).map((entry) => entry.name);
  }

  /** @param {string} relative */
  async remove(relative) {
    const full = this.resolveInside(relative);
    await fs.rm(full, { recursive: true, force: true });
  }

  /** @param {string} relative @param {string} text */
  async writeText(relative, text) {
    const full = this.resolveInside(relative);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, String(text), "utf8");
    return full;
  }

  /** @param {string} relative @returns {Promise<string | null>} */
  async readText(relative) {
    const full = this.resolveInside(relative);
    try {
      return await fs.readFile(full, "utf8");
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      await this.logCorrupt(relative, error);
      return null;
    }
  }

  /** @param {string} relative @param {string} trashPrefix */
  async moveToTrash(relative, trashPrefix = "item") {
    const full = this.resolveInside(relative);
    const exists = await fs.stat(full).catch(() => null);
    if (!exists) return false;
    await this.ensureDir("trash");
    const dest = this.resolveInside(path.join("trash", `${trashPrefix}-${Date.now()}-${randomUUID().slice(0, 6)}`));
    await fs.rename(full, dest);
    return true;
  }

  async logCorrupt(relative, error) {
    try {
      await this.ensureDir("logs");
      await this.appendJsonl("logs/corrupt.jsonl", {
        at: new Date().toISOString(),
        file: relative,
        error: String(error?.message ?? error),
      });
    } catch {
      /* logging must never block reads */
    }
  }

  withSettingsLock(fn) {
    return this.withLock("__settings__", this.resolveInside(".settings.lock"), fn);
  }

  async readSettings() {
    try {
      const file = this.resolveInside("settings.json");
      const value = JSON.parse(await withJsonFile(file, () => fs.readFile(file, "utf8")));
      if (!value || typeof value !== "object" || Array.isArray(value) ||
          typeof value.allowWebSearch !== "boolean" ||
          (value.storeSourceSnapshot !== undefined && typeof value.storeSourceSnapshot !== "boolean")) {
        throw new Error("隐私设置格式无效");
      }
      return value;
    } catch (error) {
      if (error.code === "ENOENT") return null;
      fail("storage-corrupt", "无法读取 settings.json，已暂停联网检索和原文留存。请备份并修复设置文件后刷新。");
    }
  }

  async getSettings() {
    try {
      return { ...DEFAULT_SETTINGS, ...await this.readSettings() };
    } catch (error) {
      if (error.code !== "storage-corrupt") throw error;
      return { ...DEFAULT_SETTINGS, allowWebSearch: false, settingsWarning: error.message };
    }
  }

  /** @param {Record<string, unknown>} patch */
  async saveSettings(patch) {
    return this.withSettingsLock(async () => {
      const current = await this.readSettings();
      const next = { ...DEFAULT_SETTINGS, ...current, ...patch, schemaVersion: 1 };
      if (typeof next.allowWebSearch !== "boolean" || typeof next.storeSourceSnapshot !== "boolean") {
        fail("bad-args", "隐私设置必须为布尔值。");
      }
      delete next.settingsWarning;
      await this.writeJson("settings.json", next);
      return next;
    });
  }

  // ── projects ────────────────────────────────────────────────────────────

  /** @returns {Promise<any[]>} */
  async listProjects() {
    const dirs = await this.listDirs("projects");
    const projects = [];
    for (const id of dirs) {
      const value = await this.readJson(path.join("projects", id, "project.json"), null, row => validProject(row, id));
      if (value) projects.push(value);
    }
    return projects.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  }

  /** @param {string} projectId */
  async getProject(projectId) {
    const id = assertId(projectId, "projectId");
    const value = await this.readJson(path.join("projects", id, "project.json"), null, row => validProject(row, id));
    if (!value) fail("not-found", `项目不存在：${id}`);
    return value;
  }

  /** @param {any} project */
  async saveProject(project) {
    const id = assertId(project?.projectId, "projectId");
    await this.writeJson(path.join("projects", id, "project.json"), project);
    return project;
  }

  /** @param {string} projectId */
  async deleteProject(projectId) {
    const id = assertId(projectId, "projectId");
    return this.moveToTrash(path.join("projects", id), "project");
  }

  // ── cards / constraints / craft / relations / evidence ─────────────────

  /** @param {string} projectId */
  async listEntities(projectId, group) {
    const id = assertId(projectId, "projectId");
    const files = await this.listJsonFiles(path.join("projects", id, group), true);
    const rows = [];
    for (const file of files) {
      const key = path.basename(file, ".json");
      rows.push(await this.readJson(file, null, row => validEntity(row, id, group, key), true));
    }
    return rows;
  }

  async listCards(projectId) {
    const cards = await this.listEntities(projectId, "cards");
    return cards.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "zh"));
  }

  /** @param {string} projectId @param {string} cardId */
  async getCard(projectId, cardId) {
    const pid = assertId(projectId, "projectId");
    const cid = assertId(cardId, "cardId");
    const value = await this.readJson(path.join("projects", pid, "cards", `${cid}.json`), null,
      row => validEntity(row, pid, "cards", cid));
    if (!value) fail("not-found", `人物卡不存在：${cid}`);
    return value;
  }

  /** @param {string} projectId @param {any} card */
  async saveCard(projectId, card) {
    const pid = assertId(projectId, "projectId");
    const cid = assertId(card?.personaId, "personaId");
    await this.writeJson(path.join("projects", pid, "cards", `${cid}.json`), { status: "draft", ...card });
    return card;
  }

  /** @param {string} projectId @param {string} cardId */
  async deleteCard(projectId, cardId) {
    const pid = assertId(projectId, "projectId");
    const cid = assertId(cardId, "cardId");
    return this.moveToTrash(path.join("projects", pid, "cards", `${cid}.json`), "card");
  }

  /** @param {string} projectId */
  async listConstraints(projectId) {
    return this.listEntities(projectId, "constraints");
  }

  /** @param {string} projectId @param {any} constraint */
  async saveConstraint(projectId, constraint) {
    const pid = assertId(projectId, "projectId");
    const cid = assertId(constraint?.constraintId, "constraintId");
    await this.writeJson(path.join("projects", pid, "constraints", `${cid}.json`), {
      status: "active", scope: constraint.targetId ? "character" : "book", strength: "hard", ...constraint,
    });
    return constraint;
  }

  /** @param {string} projectId @param {string} constraintId */
  async deleteConstraint(projectId, constraintId) {
    const pid = assertId(projectId, "projectId");
    const cid = assertId(constraintId, "constraintId");
    return this.moveToTrash(path.join("projects", pid, "constraints", `${cid}.json`), "constraint");
  }

  /** @param {string} projectId */
  async listCraft(projectId) {
    return this.listEntities(projectId, "craft");
  }

  /** @param {string} projectId @param {any} pattern */
  async saveCraft(projectId, pattern) {
    const pid = assertId(projectId, "projectId");
    const cid = assertId(pattern?.patternId, "patternId");
    await this.writeJson(path.join("projects", pid, "craft", `${cid}.json`), pattern);
    return pattern;
  }

  /** @param {string} projectId */
  async listRelations(projectId) {
    return this.listEntities(projectId, "relations");
  }

  /** @param {string} projectId @param {any} relation */
  async saveRelation(projectId, relation) {
    const pid = assertId(projectId, "projectId");
    const rid = assertId(relation?.relationId, "relationId");
    await this.writeJson(path.join("projects", pid, "relations", `${rid}.json`), relation);
    return relation;
  }

  /** @param {string} projectId @param {any} evidence */
  async saveEvidence(projectId, evidence) {
    const pid = assertId(projectId, "projectId");
    const eid = assertId(evidence?.evidenceId, "evidenceId");
    await this.writeJson(path.join("projects", pid, "evidence", `${eid}.json`), evidence);
    return evidence;
  }

  /** @param {string} projectId */
  async listEvidence(projectId) {
    const id = assertId(projectId, "projectId");
    const files = await this.listJsonFiles(path.join("projects", id, "evidence"));
    const rows = [];
    for (const file of files) {
      const value = await this.readJson(file, null);
      if (value) rows.push(value);
    }
    return rows;
  }

  /** @param {string} projectId @param {any} event */
  async appendRevision(projectId, event) {
    const id = assertId(projectId, "projectId");
    await this.appendJsonl(path.join("projects", id, "revisions", "events.jsonl"), event);
  }

  // ── reference library ───────────────────────────────────────────────────

  async listWorks() {
    const ids = await this.listDirs("library/works");
    const works = [];
    for (const id of ids) {
      const value = await this.readJson(path.join("library/works", id, "work.json"), null, row => validWork(row, id));
      if (value) works.push(value);
    }
    return works.sort((a, b) => String(b.importedAt || "").localeCompare(String(a.importedAt || "")));
  }

  /** @param {string} workId */
  async getWork(workId) {
    const id = assertId(workId, "workId");
    const value = await this.readJson(path.join("library/works", id, "work.json"), null, row => validWork(row, id));
    if (!value) fail("not-found", `参考作品不存在：${id}`);
    return value;
  }

  /** @param {any} work */
  async saveWork(work) {
    const id = assertId(work?.workId, "workId");
    await this.writeJson(path.join("library/works", id, "work.json"), work);
    return work;
  }

  /** @param {string} workId @param {any} extract */
  async saveExtract(workId, extract) {
    const id = assertId(workId, "workId");
    await this.writeJson(path.join("library/works", id, "extracts", `${extract.extractId}.json`), extract);
    return extract;
  }

  // ── search / jobs / tag packs / snapshots ──────────────────────────────

  /** @param {any} search */
  async saveSearch(search) {
    const id = assertId(search?.searchId, "searchId");
    await this.writeJson(path.join("search", `${id}.json`), search);
    return search;
  }

  /** @param {string} searchId */
  async getSearch(searchId) {
    const id = assertId(searchId, "searchId");
    const value = await this.readJson(path.join("search", `${id}.json`), null);
    if (!value) fail("not-found", `检索记录不存在：${id}`);
    return value;
  }

  /** @param {any} job */
  async saveJob(job) {
    const id = assertId(job?.jobId, "jobId");
    await this.writeJson(path.join("jobs", `${id}.json`), job);
    return job;
  }

  /** @param {string} jobId */
  async getJob(jobId) {
    const id = assertId(jobId, "jobId");
    const value = await this.readJson(path.join("jobs", `${id}.json`), null);
    if (!value) fail("not-found", `任务不存在：${id}`);
    return value;
  }

  async listTagPacks() {
    const files = await this.listJsonFiles("tag-packs");
    const packs = [];
    for (const file of files) {
      const value = await this.readJson(file, null);
      if (value) packs.push(value);
    }
    return packs;
  }

  /** @param {any} pack */
  async saveTagPack(pack) {
    const id = assertId(pack?.packId, "packId");
    await this.writeJson(path.join("tag-packs", `${id}.json`), pack);
    return pack;
  }

  /** Custom tags are global to this workspace. */
  async getCustomTags() {
    return this.readJson("tags/custom.json", [], tags => validTags(tags));
  }

  /** Project-scoped tag pack; 0.2 keeps global tags for legacy compatibility. */
  async getProjectTags(projectId) {
    const pid = assertId(projectId, "projectId");
    return this.readJson(path.join("projects", pid, "tags", "custom.json"), [], tags => validTags(tags, pid));
  }

  /** @param {any[]} tags */
  async saveCustomTags(tags) {
    const list = Array.isArray(tags) ? tags : [];
    await this.writeJson("tags/custom.json", list);
    return list;
  }

  /** @param {string} projectId @param {any[]} tags */
  async saveProjectTags(projectId, tags) {
    const pid = assertId(projectId, "projectId");
    const list = Array.isArray(tags) ? tags : [];
    await this.writeJson(path.join("projects", pid, "tags", "custom.json"), list);
    return list;
  }

  /** @param {string} projectId @param {any} capture */
  async saveCapture(projectId, capture) {
    const pid = assertId(projectId, "projectId");
    const cid = assertId(capture?.captureId, "captureId");
    await this.writeJson(path.join("projects", pid, "captures", `${cid}.json`), capture);
    return capture;
  }

  /** @param {string} projectId */
  async listCaptures(projectId) {
    const pid = assertId(projectId, "projectId");
    const files = await this.listJsonFiles(path.join("projects", pid, "captures"));
    const rows = [];
    for (const file of files) {
      const value = await this.readJson(file, null);
      if (value) rows.push(value);
    }
    return rows.sort((a, b) => String(b.capturedAt || "").localeCompare(String(a.capturedAt || "")));
  }

  /** @param {string} projectId @param {any} snapshot */
  async saveSnapshot(projectId, snapshot) {
    const pid = assertId(projectId, "projectId");
    const sid = assertId(snapshot?.snapshotId, "snapshotId");
    await this.writeJson(path.join("projects", pid, "snapshots", `${sid}.json`), snapshot);
    return snapshot;
  }

  async findSnapshot(projectId, snapshotId) {
    const file = path.join("projects", assertId(projectId), "snapshots", assertId(snapshotId) + ".json");
    try {
      const snapshot = JSON.parse(await fs.readFile(this.resolveInside(file), "utf8"));
      if (snapshot === null) fail("snapshot-invalid", "快照为空。");
      return snapshot;
    } catch (error) {
      if (error.code === "ENOENT") return null;
      fail("storage-corrupt", "无法读取已有快照，已停止导出以保护原文件。");
    }
  }

  /** @param {string} projectId */
  async listSnapshots(projectId) {
    const pid = assertId(projectId, "projectId");
    const files = await this.listJsonFiles(path.join("projects", pid, "snapshots"));
    const rows = [];
    for (const file of files) {
      const value = await this.readJson(file, null);
      if (value) rows.push(value);
    }
    return rows.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }

  /**
   * Serialize writes to one project (in-process) and guard against a second
   * writer with a short-lived lock file (best effort across processes).
   * @template T
   * @param {string} projectId
   * @param {() => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async withProjectLock(projectId, fn) {
    const id = assertId(projectId, "projectId");
    // A file held open inside a project prevents moving it to trash on Windows.
    // Lock beside it so stale edits cannot recreate a deleted directory either.
    const file = this.resolveInside(path.join("projects", `.${id}.lock`));
    return this.withLock(file, file, fn);
  }

  /** Serialize global custom-tag read/modify/write operations. */
  async withTagLock(fn) {
    const file = this.resolveInside(path.join("tags", ".lock"));
    return this.withLock(file, file, fn);
  }

  async withLibraryLock(fn) {
    const file = this.resolveInside("library/.import.lock");
    return this.withLock(file, file, fn);
  }

  /**
   * @template T
   * @param {string} id
   * @param {string} lockFile
   * @param {() => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async withLock(id, lockFile, fn) {
    const previous = PROCESS_LOCKS.get(id) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    const queued = previous.then(() => current);
    PROCESS_LOCKS.set(id, queued);
    await previous;
    let handle = null;
    try {
      await fs.mkdir(path.dirname(lockFile), { recursive: true });
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          handle = await fs.open(lockFile, "wx");
          break;
        } catch (error) {
          if (error?.code !== "EEXIST" || attempt > 0) fail("conflict", "数据正在被另一个写入者修改，请稍后重试。");
          const stat = await fs.stat(lockFile).catch(() => null);
          if (stat && Date.now() - stat.mtimeMs > 60_000) await fs.unlink(lockFile).catch(() => undefined);
          else fail("conflict", "数据正在被另一个写入者修改，请稍后重试。");
        }
      }
      return await fn();
    } finally {
      if (handle) {
        await handle.close().catch(() => undefined);
        await fs.unlink(lockFile).catch(() => undefined);
      }
      release();
      if (PROCESS_LOCKS.get(id) === queued) PROCESS_LOCKS.delete(id);
    }
  }
}

export { ROOT_NAME, DEFAULT_SETTINGS };

/**
 * Windows antivirus/indexers can briefly lock a destination during atomic
 * replace. Never truncate an existing record as a fallback.
 * @param {string} temp
 * @param {string} full
 */
async function renameWithRetry(temp, full) {
  const retryable = new Set(["EPERM", "EBUSY", "EACCES", "EEXIST"]);
  const attempts = 10;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await fs.rename(temp, full);
      return;
    } catch (error) {
      if (!retryable.has(error?.code) || attempt === attempts) {
        await fs.unlink(temp).catch(() => undefined);
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 15));
    }
  }
}
