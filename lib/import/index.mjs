import fs from "node:fs/promises";
import path from "node:path";
import { fail } from "../core/errors.mjs";
import { sha256 } from "../core/ids.mjs";
import { safeTitle } from "../core/text.mjs";
import { decodeText, splitChapters } from "./text.mjs";
import { parseDocx, parseEpub } from "./epub.mjs";
import { SUPPORTED_EXTENSIONS, assertSupportedFileName, fileExtension, MAX_IMPORT_BYTES } from "./limits.mjs";

/**
 * Parse one novel file into chapters. Text is returned in memory; callers decide
 * whether to persist a source snapshot (default: no).
 * @param {{ buffer: Uint8Array | ArrayBuffer; fileName: string; encoding?: string }} input
 * @returns {{ title: string; format: string; encoding: string; chapters: { index: number; title: string; text: string; wordCount: number }[]; hash: string; bytes: number }}
 */
export function parseFileBuffer(input) {
  const fileName = String(input.fileName || "").trim();
  if (!fileName) fail("bad-args", "缺少文件名。");
  assertSupportedFileName(fileName);
  const buffer = input.buffer instanceof Uint8Array ? input.buffer : new Uint8Array(input.buffer);
  if (!buffer.length) fail("empty-text", "文件是空的。");
  if (buffer.byteLength > MAX_IMPORT_BYTES) fail("file-too-large", `文件超过 ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)}MB。`);
  const ext = fileExtension(fileName);
  const fallbackTitle = safeTitle(fileName.replace(/\.[^.]+$/, ""));

  if (ext === "epub") {
    const parsed = parseEpub(buffer);
    return {
      title: safeTitle(parsed.title || fallbackTitle),
      format: "epub",
      encoding: "utf-8",
      chapters: parsed.chapters,
      hash: sha256(buffer),
      bytes: buffer.byteLength,
    };
  }
  if (ext === "docx") {
    const parsed = parseDocx(buffer);
    return {
      title: safeTitle(parsed.title || fallbackTitle),
      format: "docx",
      encoding: "utf-8",
      chapters: splitChapters(parsed.text),
      hash: sha256(buffer),
      bytes: buffer.byteLength,
    };
  }

  const decoded = decodeText(buffer, input.encoding || "auto");
  return {
    title: fallbackTitle,
    format: ext === "md" || ext === "markdown" ? "md" : "txt",
    encoding: decoded.encoding,
    chapters: splitChapters(decoded.text),
    hash: sha256(buffer),
    bytes: buffer.byteLength,
  };
}

/**
 * Plan a folder import without reading file bodies.
 * @param {string} root
 * @param {{ recursive?: boolean; maxFiles?: number; maxBytes?: number; maxDepth?: number }} [options]
 */
export async function scanNovelFolder(root, options = {}) {
  const abs = path.resolve(String(root || ""));
  const stat = await fs.stat(abs).catch(() => null);
  if (!stat?.isDirectory()) fail("dir-not-found", `不是文件夹：${abs}`);
  const recursive = options.recursive !== false;
  const maxFiles = Math.max(1, Math.min(2000, Number(options.maxFiles) || 200));
  const maxBytes = Math.max(1024, Number(options.maxBytes) || 500 * 1024 * 1024);
  const maxDepth = Math.max(1, Math.min(8, Number(options.maxDepth) || 3));
  const files = [];
  const skipped = [];
  let totalBytes = 0;

  async function walk(dir, depth) {
    if (files.length >= maxFiles) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      skipped.push({ path: dir, reason: `无法读取目录：${error?.message ?? error}` });
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= maxFiles) return;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!recursive || depth >= maxDepth) continue;
        if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "__MACOSX") continue;
        await walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = fileExtension(entry.name);
      if (!SUPPORTED_EXTENSIONS.has(ext)) {
        if (!entry.name.startsWith(".")) skipped.push({ path: full, reason: "不支持的格式" });
        continue;
      }
      const info = await fs.stat(full).catch(() => null);
      const size = info?.size ?? 0;
      if (!size) {
        skipped.push({ path: full, reason: "空文件" });
        continue;
      }
      if (size > MAX_IMPORT_BYTES) {
        skipped.push({ path: full, reason: "单文件超过 50MB" });
        continue;
      }
      if (totalBytes + size > maxBytes) {
        skipped.push({ path: full, reason: "超过本次总大小上限" });
        continue;
      }
      totalBytes += size;
      files.push({ path: full, relative: path.relative(abs, full), size, ext, fingerprint: fingerprint(info) });
    }
  }

  await walk(abs, 0);
  const planId = sha256(JSON.stringify({ abs, recursive, maxFiles, maxBytes, maxDepth, files, skipped }));
  return { planId, root: abs, files, skipped, totalBytes, truncated: files.length >= maxFiles };
}

function fingerprint(stat) {
  return sha256(JSON.stringify([stat.dev, stat.ino, stat.size, stat.mtimeMs, stat.ctimeMs]));
}

/**
 * Read one file for import, with a size guard.
 * @param {string} filePath
 * @param {string} [expected]
 * @returns {Promise<{ buffer: Buffer; fileName: string; size: number }>}
 */
export async function readNovelFile(filePath, expected) {
  const abs = path.resolve(String(filePath || ""));
  const stat = await fs.stat(abs).catch(() => null);
  if (!stat?.isFile()) fail("not-found", `不是可读的普通文件：${abs}`);
  if (stat.size > MAX_IMPORT_BYTES) fail("file-too-large", `文件超过 ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)}MB。`);
  assertSupportedFileName(abs);
  const handle = await fs.open(abs, "r");
  try {
    const initial = expected || fingerprint(stat);
    const verify = async () => {
      if (fingerprint(await handle.stat()) !== initial) fail("conflict", `文件已改变，请重新扫描：${abs}`);
    };
    await verify();
    const buffer = await handle.readFile();
    await verify();
    return { buffer, fileName: path.basename(abs), size: buffer.length };
  } finally {
    await handle.close();
  }
}
