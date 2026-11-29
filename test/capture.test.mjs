import test from "node:test";
import assert from "node:assert/strict";
import { clampCaptureInterval, normalizeBatchUrls, runCaptureBatch } from "../lib/capture.mjs";

test("batch URLs are trimmed, deduped and bounded", () => {
  assert.deepEqual(
    normalizeBatchUrls([" https://a.example/1 ", "https://a.example/1", "https://b.example/2"]),
    ["https://a.example/1", "https://b.example/2"],
  );
  assert.throws(() => normalizeBatchUrls([]), /至少/);
  assert.throws(() => normalizeBatchUrls(["ftp://a"]), /http/);
  assert.throws(() => normalizeBatchUrls(Array.from({ length: 21 }, (_, i) => `https://a.example/${i}`)), /最多/);
});

test("capture interval is clamped", () => {
  assert.equal(clampCaptureInterval(1), 1500);
  assert.equal(clampCaptureInterval(99_999), 5000);
  assert.equal(clampCaptureInterval("bad"), 2000);
});

test("abort during a page does not persist that page", async () => {
  const saved = [];
  const controller = new AbortController();
  await assert.rejects(() => runCaptureBatch({
    urls: ["https://a.example/1"],
    projectId: "p_test",
    intervalMs: 1,
    signal: controller.signal,
    store: { async saveCapture(projectId, capture) { saved.push(capture); } },
    capture: async (url) => {
      controller.abort();
      return { url, title: "页面", text: "正文" };
    },
  }), /取消/);
  assert.equal(saved.length, 0);
});

test("sequential batch persists each page and stops at login wall", async () => {
  const saved = [];
  const progress = [];
  const result = await runCaptureBatch({
    urls: ["https://a.example/1", "https://b.example/2", "https://c.example/3"],
    projectId: "p_test",
    intervalMs: 1,
    signal: undefined,
    store: { async saveCapture(projectId, capture) { saved.push({ projectId, capture }); } },
    onProgress: (value, current, message) => { progress.push({ value, current, message }); },
    capture: async (url) => {
      if (url.includes("b.example")) return { url, title: "登录页", text: "请先登录", needsLogin: true };
      return { url, title: "页面", text: "正文内容", links: [{ href: url, text: "link" }] };
    },
  });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].projectId, "p_test");
  assert.equal(result.captures.length, 1);
  assert.equal(result.failures.length, 1);
  assert.equal(result.stoppedForLogin, true);
  assert.ok(progress.length >= 2);
});
