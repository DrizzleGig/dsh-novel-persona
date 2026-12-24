/**
 * dsh-novel-persona — Host half.
 *
 * Registers model-facing tools. All persistence lives under
 * `<workspace>/.dsh-novel-persona/`; this plugin never writes another
 * novel plugin's directory and never edits prose.
 */
import path from "node:path";
import { access } from "node:fs/promises";
import { PersonaStore } from "./lib/store.mjs";
import { PersonaService } from "./lib/service.mjs";
import { TOOL_INJECT } from "./lib/inject.mjs";

export const name = "novel-persona";
export const inject = TOOL_INJECT;

const output = {
  schema: { type: "object", additionalProperties: true },
  render: (_args, value) => [
    { type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) },
  ],
};

const dirParam = {
  type: "string",
  description: "工作区根目录（绝对路径）。插件只在这个目录下的 .dsh-novel-persona/ 读写。",
};

let hostCtx = null;

function fail(code, message, details) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  throw error;
}

async function requireDir(args, exec) {
  const raw = args?.dir ?? exec?.cwd;
  if (typeof raw !== "string" || !raw.trim()) fail("bad-dir", "dir 不能为空（传工作区绝对路径）");
  const dir = path.resolve(raw);
  try {
    await access(dir);
  } catch {
    fail("dir-not-found", `dir 不存在：${dir}`);
  }
  return dir;
}

async function serviceFor(dir, exec) {
  const store = new PersonaStore(dir);
  await store.init();
  return new PersonaService({
    store,
    ctx: hostCtx,
    agent: exec?.agent ?? null,
    sessionId: exec?.agent?.session?.id ?? exec?.sessionId ?? "",
  });
}

function guarded(fn) {
  return async (args, exec) => {
    try {
      return await fn(args ?? {}, exec);
    } catch (error) {
      return {
        ok: false,
        error: error?.code ?? "persona-failed",
        message: error instanceof Error ? error.message : String(error),
        ...(error?.details ? { details: error.details } : {}),
      };
    }
  };
}

const tools = [
  {
    name: "persona_status",
    description: "查看 dsh-novel-persona 的项目/人物/约束/写法/参考作品/设置摘要；只读本包目录。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, summaryOnly: { type: "boolean" } }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.status({ projectId: args.projectId, summaryOnly: args.summaryOnly === true });
    }),
  },
  {
    name: "persona_list_projects",
    description: "列出全部人设项目；只读 .dsh-novel-persona/。",
    parameters: { type: "object", properties: { dir: dirParam }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { projects: await service.listProjects() };
    }),
  },
  {
    name: "persona_create_project",
    description: "新建一本书的人设项目；标题/题材/简介可选。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        title: { type: "string" },
        genre: { type: "string" },
        synopsis: { type: "string" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { project: await service.createProject({ title: args.title, genre: args.genre, synopsis: args.synopsis }) };
    }),
  },
  {
    name: "persona_list_cards",
    description: "列出某项目的人物卡（含定位/状态/标签/约束数）；只读。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" } },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { cards: await service.listCards(String(args.projectId)) };
    }),
  },
  {
    name: "persona_save_card",
    description: "新建或更新人物卡。knowledge.timeline 每项含 term、readerChapter、plannedChapter、knownChapter 和 evidence。更新时传 expectedRevision 或卡内 revision，冲突请重读。锁定卡先以 unlock=true 和 status=confirmed 单独解锁。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        card: { type: "object", additionalProperties: true },
        expectedRevision: { type: "number" },
        unlock: { type: "boolean" },
      },
      required: ["dir", "projectId", "card"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveCard({ projectId: String(args.projectId), card: args.card, expectedRevision: args.expectedRevision, unlock: args.unlock });
    }),
  },
  {
    name: "persona_save_constraint",
    description: "新建或更新约束（book/character/relationship/scene，hard/strong/soft）。更新传 expectedRevision 或记录内 revision，先用 persona_status 核对。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        constraint: { type: "object", additionalProperties: true },
        expectedRevision: { type: "number" },
      },
      required: ["dir", "projectId", "constraint"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { constraint: await service.saveConstraint({ projectId: String(args.projectId), constraint: args.constraint, expectedRevision: args.expectedRevision }) };
    }),
  },
  {
    name: "persona_brief",
    description: "生成写前简报。默认向模型展示 Markdown，format=json 可取结构化结果。maxChars 限制 Markdown，铁律单独超限时完整保留。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        chapter: { type: "number" },
        cast: { type: "array", items: { type: "string" } },
        maxChars: { type: "number" },
        format: { type: "string", enum: ["markdown", "json"] },
        includeDraft: { type: "boolean" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output: {
      ...output,
      render: (args, value) => value?.markdown && args?.format !== "json"
        ? [{ type: "text", text: value.markdown }]
        : output.render(args, value?.json || value),
    },
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.brief({
        projectId: String(args.projectId),
        chapter: args.chapter,
        cast: args.cast,
        maxChars: args.maxChars,
        includeDraft: args.includeDraft,
      });
    }),
  },
  {
    name: "persona_check",
    description: "写后逐处检查 OOC，按章号与正文恢复人工复核结果：硬/强约束引文、说话禁忌、知识边界（含否定保护）、互斥标签；返回 blocker/warning 与建议，不改正文。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        text: { type: "string" },
        chapter: { type: "number" },
        cast: { type: "array", items: { type: "string" } },
        includeDraft: { type: "boolean" },
      },
      required: ["dir", "projectId", "text"],
      additionalProperties: false,
    },
    output,
    timeoutMs: 60000,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.check({ projectId: String(args.projectId), text: String(args.text), chapter: args.chapter,
        cast: args.cast, includeDraft: args.includeDraft });
    }),
  },
  {
    name: "persona_import",
    description: "导入小说/原稿：给 text、path（TXT/MD/EPUB/DOCX）或 dataBase64+fileName；解析后只存元数据/章节索引/短证据，默认不落整本原文。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string", description: "项目稿必传，共享参考书不绑定项目" },
        retainOnRepeat: { type: "boolean", description: "需开启原文留存，并明确同意为已有作品补存原文" },
        kind: { type: "string", enum: ["reference", "project"], description: "默认 reference" },
        title: { type: "string" },
        text: { type: "string" },
        path: { type: "string" },
        dataBase64: { type: "string" },
        fileName: { type: "string" },
        encoding: { type: "string", description: "auto/utf-8/gb18030/utf-16le" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    timeoutMs: 120000,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      const common = {
        projectId: args.projectId ? String(args.projectId) : "",
        kind: args.kind,
        title: args.title,
        retainOnRepeat: args.retainOnRepeat,
        encoding: args.encoding,
      };
      let result;
      if (args.dataBase64) {
        result = await service.importFile({
          ...common,
          buffer: Buffer.from(String(args.dataBase64).replace(/^data:[^;]+;base64,/, ""), "base64"),
          fileName: String(args.fileName || "import.txt"),
        });
      } else if (args.path) {
        result = await service.importPath({ ...common, path: String(args.path) });
      } else if (args.text) {
        result = await service.importText({ ...common, text: String(args.text) });
      } else {
        fail("bad-args", "text、path、dataBase64 至少给一个。");
      }
      return result;
    }),
  },
  {
    name: "persona_scan_folder",
    description: "扫描文件夹，返回可导入文件与跳过清单；不读取正文、不写入。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        path: { type: "string" },
        recursive: { type: "boolean" },
        maxFiles: { type: "number" },
        maxBytes: { type: "number" },
        maxDepth: { type: "number" },
      },
      required: ["dir", "path"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.scanFolder({ path: String(args.path), recursive: args.recursive, maxFiles: args.maxFiles,
        maxBytes: args.maxBytes, maxDepth: args.maxDepth });
    }),
  },
  {
    name: "persona_start_folder_import",
    description: "开始批量导入文件夹（后台任务，返回 jobId）；逐文件状态、损坏文件跳过。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        path: { type: "string" },
        kind: { type: "string", enum: ["reference", "project"] },
        recursive: { type: "boolean" },
        maxFiles: { type: "number" },
        planId: { type: "string", description: "使用相同范围调用 persona_scan_folder 返回的 planId" },
        maxBytes: { type: "number" },
        maxDepth: { type: "number" },
        encoding: { type: "string" },
      },
      required: ["dir", "path", "planId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.startFolderImport({
        planId: args.planId,
        maxBytes: args.maxBytes,
        maxDepth: args.maxDepth,
        projectId: args.projectId ? String(args.projectId) : "",
        path: String(args.path),
        kind: args.kind,
        recursive: args.recursive,
        maxFiles: args.maxFiles,
        encoding: args.encoding,
      });
    }),
  },
  {
    name: "persona_save_tag",
    description: "新建或更新一个自定义标签（label/dimension/summary/markers/craft/pitfalls/aliases）；不能覆盖内置标签。传 projectId 时写入本书标签包，省略则写全局。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, scope: { type: "string", enum: ["project", "global"] }, tag: { type: "object", additionalProperties: true } },
      required: ["dir", "tag"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { tag: await service.saveTag({ ...(args.tag || {}), projectId: args.projectId ? String(args.projectId) : undefined, scope: args.scope }) };
    }),
  },
  {
    name: "persona_delete_tag",
    description: "删除一个自定义标签，并从人物卡上移除该标签；传 projectId + scope=project 只删本书，scope=global 删全局；内置标签不能删。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, tagId: { type: "string" }, projectId: { type: "string" }, scope: { type: "string", enum: ["project", "global"] }, expectedVersion: { type: "integer" } },
      required: ["dir", "tagId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.deleteTag(String(args.tagId), {
        expectedVersion: args.expectedVersion,
        projectId: args.projectId ? String(args.projectId) : "",
        scope: args.scope,
      });
    }),
  },
  {
    name: "persona_discover",
    description: "按标签或自由检索词联网检索同类人设小说（ctx.web.search），返回来源与查询；不下载页面正文。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        tags: { type: "array", items: { type: "string" }, description: "标签 id，如 temperament.01；可空" },
        query: { type: "string", description: "自由检索词；可空" },
        extra: { type: "string" },
        maxResults: { type: "number" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    timeoutMs: 90000,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { search: await service.discover({
        projectId: args.projectId ? String(args.projectId) : "",
        tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
        query: args.query,
        extra: args.extra,
        maxResults: args.maxResults,
      }) };
    }),
  },
  {
    name: "persona_add_manual_search",
    description: "浏览器辅助检索：把用户在浏览器里搜到的结果按「标题 | URL | 摘要」回填，生成可浅学的来源列表。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
        query: { type: "string" },
        text: { type: "string" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { search: await service.addManualSearch({
        projectId: args.projectId ? String(args.projectId) : "",
        tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
        query: args.query,
        text: args.text,
      }) };
    }),
  },
  {
    name: "persona_browser_login",
    description: "打开带独立持久化配置的 Edge/Chrome 登录窗口；由使用者自己登录目标网站，插件不保存密码。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, url: { type: "string", description: "登录入口 URL；默认起点" } },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    timeoutMs: 60000,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserLogin({ url: args.url ? String(args.url) : undefined });
    }),
  },
  {
    name: "persona_browser_status",
    description: "查看登录态浏览器会话（端口/配置目录）与可用的浏览器检索源。",
    parameters: {
      type: "object",
      properties: { dir: dirParam },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserStatus();
    }),
  },
  {
    name: "persona_browser_capture",
    description: "用登录态浏览器抓取一个用户指定页面，返回标题/正文/链接；只抓单页，不自动翻页。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        url: { type: "string" },
        waitMs: { type: "number" },
      },
      required: ["dir", "url"],
      additionalProperties: false,
    },
    output,
    timeoutMs: 90000,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserCapture({ url: String(args.url), waitMs: args.waitMs });
    }),
  },
  {
    name: "persona_browser_search",
    description: "用登录态浏览器抓取一次搜索页（必应/百度/起点/晋江/番茄/知乎），返回候选链接；可选存为可浅学来源。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
        engine: { type: "string", description: "bing/baidu/qidian/jjwxc/fanqie/zhihu" },
        query: { type: "string" },
        waitMs: { type: "number" },
      },
      required: ["dir", "engine", "query"],
      additionalProperties: false,
    },
    output,
    timeoutMs: 90000,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserSearch({
        projectId: args.projectId ? String(args.projectId) : "",
        tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
        engine: String(args.engine),
        query: String(args.query),
        waitMs: args.waitMs,
      });
    }),
  },
  {
    name: "persona_browser_capture_batch",
    description: "启动批量登录态抓取队列（最多 20 页，顺序、限速、可取消）；每页抓完立即入库，失败列 URL。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        urls: { type: "array", items: { type: "string" } },
        intervalMs: { type: "number", description: "页面间隔，1500–5000ms，默认 2000" },
        title: { type: "string" },
      },
      required: ["dir", "projectId", "urls"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.startBrowserCaptureBatch({
        projectId: String(args.projectId),
        urls: Array.isArray(args.urls) ? args.urls.map(String) : [],
        intervalMs: args.intervalMs,
        title: args.title,
      });
    }),
  },
  {
    name: "persona_list_captures",
    description: "列出某项目已入库的浏览器抓取页（标题/URL/时间/正文长度）。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" } },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { captures: await service.listCaptures(String(args.projectId)) };
    }),
  },
  {
    name: "persona_browser_stop",
    description: "关闭由 persona 打开的登录态浏览器（不影响用户自己的浏览器）。",
    parameters: {
      type: "object",
      properties: { dir: dirParam },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserStop();
    }),
  },
  {
    name: "persona_fetch_url",
    description: "读取一个用户选定的公开网页（单页、非爬虫），返回标题/摘要；用于浏览器辅助学习。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, url: { type: "string" } },
      required: ["dir", "url"],
      additionalProperties: false,
    },
    output,
    timeoutMs: 60000,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.fetchUrl({ url: String(args.url) });
    }),
  },
  {
    name: "persona_learn",
    description: "对一次检索做浅学，产出候选“人设→写法”模式（后台任务，返回 jobId）；不自动确认。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        searchId: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["dir", "projectId", "searchId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.startLearn({
        projectId: String(args.projectId),
        searchId: String(args.searchId),
        tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
      });
    }),
  },
  {
    name: "persona_job_status",
    description: "读取导入/学习任务状态；只读。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, jobId: { type: "string" }, includeDetails: { type: "boolean" } },
      required: ["dir", "jobId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { job: await service.jobStatus(String(args.jobId), args.includeDetails === true) };
    }),
  },
  {
    name: "persona_cancel_job",
    description: "取消导入/学习任务；保留已完成部分。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, jobId: { type: "string" } },
      required: ["dir", "jobId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { job: await service.cancelJob(String(args.jobId)) };
    }),
  },
  {
    name: "persona_export_snapshot",
    description: "导出给 kit 的一次性人设快照。previewOnly=true 仅预览。有兼容风险时先返回 preview，请作者确认后用 expectedSnapshotId 传回该预览的 snapshotId。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        includeDraft: { type: "boolean" },
        previewOnly: { type: "boolean" },
        expectedSnapshotId: { type: "string" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      const spec = { projectId: String(args.projectId), includeDraft: Boolean(args.includeDraft) };
      const preview = await service.previewSnapshot(spec);
      if (args.previewOnly || (preview.warnings.length && !args.expectedSnapshotId)) return { preview };
      const snapshot = await service.exportSnapshot({ ...spec, expectedSnapshotId: args.expectedSnapshotId ?? preview.snapshotId });
      return { snapshot, warnings: preview.warnings };
    }),
  },
  {
    name: "persona_list_craft",
    description: "列出某项目的“人设→写法”候选/已确认模式；只读。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" } },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { craft: await service.listCraft(String(args.projectId)) };
    }),
  },
  {
    name: "persona_confirm_craft",
    description: "确认/拒绝一条写法候选；确认后才进 persona_brief 与 kit 快照。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        patternId: { type: "string" },
        status: { type: "string", enum: ["confirmed", "rejected"] },
        expectedRevision: { type: "integer" },
        asAuthorHint: { type: "boolean", description: "无证据模板仅在作者明确选择后转为个人提示" },
        note: { type: "string" },
      },
      required: ["dir", "projectId", "patternId", "status"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return { pattern: await service.confirmCraft({
        projectId: String(args.projectId),
        patternId: String(args.patternId),
        status: args.status,
        expectedRevision: args.expectedRevision,
        asAuthorHint: args.asAuthorHint,
        note: args.note,
      }) };
    }),
  },
];

export function apply(ctx) {
  hostCtx = ctx;
  for (const definition of tools) {
    if (typeof ctx.tools?.register !== "function") continue;
    ctx.effect(() => ctx.tools.register(definition));
  }
}

export { tools };
