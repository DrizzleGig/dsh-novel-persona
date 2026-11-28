import { createHash, randomUUID } from "node:crypto";
import { fail } from "./errors.mjs";

/**
 * @param {string} prefix
 * @returns {string}
 */
export function newId(prefix) {
  const clean = String(prefix || "id").replace(/[^a-z0-9_-]/gi, "").slice(0, 12) || "id";
  return `${clean}_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/**
 * Safe id check for user-supplied ids (allows p_/c_/r_ etc).
 * @param {unknown} value
 * @param {string} [label]
 * @returns {string}
 */
export function assertId(value, label = "id") {
  const id = typeof value === "string" ? value.trim() : "";
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
    fail("bad-args", `${label} 不合法（只允许字母、数字、_、-，最长 80）。`);
  }
  return id;
}

/**
 * @param {string | Buffer} input
 * @returns {string}
 */
export function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

/**
 * @param {string} value
 * @returns {string}
 */
export function safeStem(value) {
  return String(value || "untitled")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "untitled";
}
