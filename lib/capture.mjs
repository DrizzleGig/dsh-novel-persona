import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";

/**
 * Validate a user-supplied batch. Single-page capture is still the unit of
 * work; this only bounds how many pages one job may request.
 * @param {string[] | string} input
 * @param {{ max?: number }} [options]
 */
export function normalizeBatchUrls(input, options = {}) {
  const max = Math.max(1, Math.min(20, Number(options.max) || 20));
  const raw = Array.isArray(input) ? input : String(input || "").split(/\r?\n/);
  const urls = [];
  for (const item of raw) {
    const value = String(item || "").trim();
    if (!value) continue;
    let parsed;
    try { parsed = new URL(value); } catch { fail("bad-args", `URL 不合法：${value}`); }
    if (!/^https?:$/i.test(parsed.protocol)) fail("bad-args", `只支持 http/https：${value}`);
    const normalized = parsed.toString();
    if (!urls.includes(normalized)) urls.push(normalized);
  }
  if (!urls.length) fail("bad-args", "至少给一个要抓取的 URL。");
  if (urls.length > max) fail("bad-args", `一次最多抓取 ${max} 页；当前 ${urls.length} 页。`);
  return urls;
}

/** @param {number} value */
export function clampCaptureInterval(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 2000;
  return Math.max(1500, Math.min(5000, Math.round(number)));
}

function abortError() {
  const error = new Error("任务已取消");
  error.name = "AbortError";
  return error;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(() => {
      signal?.removeEventListener?.("abort", onAbort);
      resolve();
    }, Math.max(0, ms));
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener?.("abort", onAbort, { once: true });
  });
}

/**
 * Sequential capture queue: one page at a time, interval-limited, no concurrent
 * hammering. Each successful page is persisted immediately so a cancel/failure
 * keeps the pages already captured.
 * @param {{
 *   urls: string[]; projectId: string; intervalMs?: number;
 *   capture: (url: string) => Promise<any>;
 *   store: { saveCapture: (projectId: string, capture: any) => Promise<any> };
 *   signal?: AbortSignal;
 *   onProgress?: (percent: number, current: string, message: string) => Promise<void> | void;
 * }} input
 */
export async function runCaptureBatch(input) {
  const urls = Array.isArray(input.urls) ? input.urls : [];
  const captures = [];
  const failures = [];
  let stoppedForLogin = false;
  const interval = clampCaptureInterval(input.intervalMs);
  for (let index = 0; index < urls.length; index += 1) {
    if (input.signal?.aborted) throw abortError();
    const url = urls[index];
    await input.onProgress?.(
      Math.round((index / urls.length) * 100),
      `第 ${index + 1}/${urls.length} 页`,
      url,
    );
    try {
      const page = await input.capture(url);
      if (input.signal?.aborted) throw abortError();
      if (page?.needsLogin) {
        failures.push({ url, code: "needs-login", message: "页面要求登录/验证码，已停止队列。" });
        stoppedForLogin = true;
        break;
      }
      const capture = {
        schemaVersion: 1,
        captureId: newId("cap"),
        projectId: input.projectId,
        url: String(page?.url || url),
        title: String(page?.title || page?.url || url).slice(0, 300),
        text: String(page?.text || "").slice(0, 30_000),
        snippet: String(page?.snippet || "").slice(0, 1000),
        links: Array.isArray(page?.links) ? page.links.slice(0, 300) : [],
        capturedAt: new Date().toISOString(),
      };
      await input.store.saveCapture(input.projectId, capture);
      captures.push({
        captureId: capture.captureId,
        url: capture.url,
        title: capture.title,
        snippet: capture.snippet,
        textLength: capture.text.length,
      });
    } catch (error) {
      if (error?.name === "AbortError" || input.signal?.aborted) throw abortError();
      if (["not-found", "storage-corrupt"].includes(error?.code)) throw error;
      failures.push({ url, message: String(error?.message ?? error) });
    }
    if (index < urls.length - 1) await sleep(interval, input.signal);
  }
  await input.onProgress?.(100, "完成", `${captures.length} 页入库 / ${failures.length} 页失败`);
  return { captures, failures, stoppedForLogin, intervalMs: interval };
}
