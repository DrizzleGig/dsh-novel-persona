// Adapted from dsh-novel-character/lib/import/limits.mjs (MIT, same workspace).
import { fail } from "../core/errors.mjs";

/** Hard ceiling for one import, before decoding/unpacking. */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

export const SUPPORTED_EXTENSIONS = new Set(["txt", "md", "markdown", "epub", "docx"]);

/** @param {string} fileName */
export function fileExtension(fileName) {
  const base = String(fileName ?? "").split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

/** @param {string} fileName */
export function assertSupportedFileName(fileName) {
  const ext = fileExtension(fileName);
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    fail("unsupported-file", `不支持的文件类型：${ext || "无扩展名"}。支持 TXT/MD/EPUB/DOCX。`);
  }
  return ext;
}

/** @param {number} bytes @param {number} [limit] */
export function assertImportSize(bytes, limit = MAX_IMPORT_BYTES) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) fail("bad-args", "导入大小无效。");
  if (size > limit) {
    fail("import-too-large", `文件太大（${(size / 1024 / 1024).toFixed(1)} MB），上限 ${(limit / 1024 / 1024).toFixed(0)} MB。`);
  }
  return size;
}
