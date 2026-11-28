import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";

const ACTIVE = new Map();

/**
 * Persistent job state + in-process AbortController.
 * UI polls jobStatus; tools can return the job id immediately.
 */
export class JobManager {
  /** @param {import("./store.mjs").PersonaStore} store */
  constructor(store) {
    this.store = store;
  }

  /**
   * @param {{ kind: string; projectId?: string; title?: string }} input
   */
  async create(input) {
    const now = new Date().toISOString();
    const job = {
      schemaVersion: 1,
      jobId: newId("j"),
      kind: String(input.kind || "task"),
      projectId: input.projectId ? String(input.projectId) : "",
      title: String(input.title || "").slice(0, 160),
      status: "queued",
      progress: 0,
      current: "",
      message: "",
      resultRef: "",
      result: null,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
    await this.store.saveJob(job);
    return job;
  }

  /** @param {string} jobId */
  async get(jobId) {
    return this.store.getJob(jobId);
  }

  async list(projectId) {
    const files = await this.store.listJsonFiles("jobs");
    const jobs = [];
    for (const file of files) {
      const value = await this.store.readJson(file, null);
      if (!value) continue;
      if (projectId && value.projectId !== projectId) continue;
      jobs.push(value);
    }
    return jobs.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }

  /**
   * Create + start a job in the background.
   * @param {{ kind: string; projectId?: string; title?: string }} input
   * @param {(ctx: { progress: (value: number, current?: string, message?: string) => Promise<void>; signal: AbortSignal }) => Promise<any>} task
   */
  async start(input, task) {
    const job = await this.create(input);
    const controller = new AbortController();
    ACTIVE.set(job.jobId, controller);
    void this.run(job, task, controller).catch(() => undefined);
    return job;
  }

  /**
   * Create + await a job (tests, CLI, small imports).
   */
  async runNow(input, task) {
    const job = await this.create(input);
    const controller = new AbortController();
    ACTIVE.set(job.jobId, controller);
    await this.run(job, task, controller);
    return this.get(job.jobId);
  }

  async run(job, task, controller) {
    const progress = async (value, current = "", message = "") => {
      const next = await this.get(job.jobId).catch(() => job);
      next.status = "running";
      next.progress = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
      next.current = String(current || "").slice(0, 300);
      next.message = String(message || "").slice(0, 500);
      next.updatedAt = new Date().toISOString();
      await this.store.saveJob(next);
      return next;
    };
    try {
      await progress(1, "开始", "");
      const result = await task({ progress, signal: controller.signal });
      if (controller.signal.aborted) {
        await this.finish(job.jobId, "canceled", null, { code: "job-canceled", message: "任务已取消。" });
        return;
      }
      await this.finish(job.jobId, "succeeded", result, null);
    } catch (error) {
      if (controller.signal.aborted || error?.name === "AbortError") {
        await this.finish(job.jobId, "canceled", null, { code: "job-canceled", message: "任务已取消。" });
      } else {
        await this.finish(job.jobId, "failed", null, {
          code: error?.code || "job-failed",
          message: String(error?.message ?? error),
        });
      }
    } finally {
      ACTIVE.delete(job.jobId);
    }
  }

  async finish(jobId, status, result, error) {
    const job = await this.get(jobId).catch(() => null);
    if (!job) return;
    job.status = status;
    job.progress = status === "succeeded" ? 100 : job.progress;
    if (result !== null && result !== undefined) {
      const serialized = safeSerialize(result);
      if (serialized.length <= 100_000) job.result = JSON.parse(serialized);
      else job.resultRef = String(result?.resultRef || result?.jobId || "");
    }
    job.error = error;
    job.updatedAt = new Date().toISOString();
    await this.store.saveJob(job);
    return job;
  }

  /** @param {string} jobId */
  async cancel(jobId) {
    const job = await this.get(jobId);
    if (["succeeded", "failed", "canceled"].includes(job.status)) return job;
    const controller = ACTIVE.get(jobId);
    if (controller) controller.abort();
    job.status = "canceled";
    job.message = "已请求取消";
    job.updatedAt = new Date().toISOString();
    await this.store.saveJob(job);
    return job;
  }

  /** @param {string} jobId */
  async wait(jobId, timeoutMs = 30_000) {
    const started = Date.now();
    for (;;) {
      const job = await this.get(jobId);
      if (["succeeded", "failed", "canceled"].includes(job.status)) return job;
      if (Date.now() - started > timeoutMs) fail("job-busy", "任务仍在运行。", { jobId });
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
  }
}

function safeSerialize(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return "null";
  }
}
