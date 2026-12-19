import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";

const ACTIVE = new Map();

// Order writes and cancellation within a job, without waiting on a model stream.
function registerJob(jobId) {
  const controller = new AbortController();
  let tail = Promise.resolve();
  const enqueue = (fn) => {
    const result = tail.then(fn);
    tail = result.catch(() => undefined);
    return result;
  };
  const commit = (fn) => enqueue(() => {
    controller.signal.throwIfAborted();
    return fn();
  });
  const active = { controller, commit, enqueue };
  ACTIVE.set(jobId, active);
  return active;
}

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
  async get(jobId, includeDetails = false) {
    const job = await this.store.getJob(jobId);
    if (includeDetails && job.resultRef === `jobs/results/${jobId}.json`) {
      job.result = await this.store.readJson(job.resultRef, null, value => !!value && typeof value === "object", true);
    }
    return job;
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
   * @param {(ctx: { progress: (value: number, current?: string, message?: string) => Promise<any>; signal: AbortSignal; commit: (fn: () => Promise<any>) => Promise<any> }) => Promise<any>} task
   */
  async start(input, task) {
    const job = await this.create(input);
    void this.run(job, task, registerJob(job.jobId)).catch(() => undefined);
    return job;
  }

  /**
   * Create + await a job (tests, CLI, small imports).
   */
  async runNow(input, task) {
    const job = await this.create(input);
    await this.run(job, task, registerJob(job.jobId));
    return this.get(job.jobId);
  }

  async run(job, task, { controller, commit, enqueue }) {
    const progress = (value, current = "", message = "") => commit(async () => {
      const next = await this.get(job.jobId).catch(() => job);
      next.status = "running";
      next.progress = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
      next.current = String(current || "").slice(0, 300);
      next.message = String(message || "").slice(0, 500);
      next.updatedAt = new Date().toISOString();
      await this.store.saveJob(next);
      return next;
    });
    try {
      await progress(1, "开始", "");
      controller.signal.throwIfAborted();
      const result = await task({ progress, signal: controller.signal, commit });
      await commit(() => this.finish(job.jobId, "succeeded", result, null));
    } catch (error) {
      await enqueue(() => {
        if (controller.signal.aborted || error?.name === "AbortError") return this.markCanceled(job.jobId);
        return this.finish(job.jobId, "failed", null, {
          code: error?.code || "job-failed",
          message: String(error?.message ?? error),
        });
      });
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
      else {
        job.resultRef = `jobs/results/${jobId}.json`;
        await this.store.writeJson(job.resultRef, result);
        job.result = { summaryOnly: true };
        for (const [key, value] of Object.entries(result)) {
          if (Array.isArray(value)) job.result[key + "Count"] = value.length;
          else if (typeof value === "number" || typeof value === "boolean") job.result[key] = value;
        }
      }
    }
    job.error = error;
    job.updatedAt = new Date().toISOString();
    await this.store.saveJob(job);
    return job;
  }

  /** @param {string} jobId */
  async cancel(jobId) {
    const active = ACTIVE.get(jobId);
    if (!active) return this.markCanceled(jobId);
    await this.get(jobId);
    active.controller.abort();
    return active.enqueue(() => this.markCanceled(jobId));
  }

  async markCanceled(jobId) {
    const job = await this.get(jobId);
    if (["succeeded", "failed", "canceled"].includes(job.status)) return job;
    job.status = "canceled";
    job.message = "任务已取消。";
    job.error = { code: "job-canceled", message: job.message };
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
