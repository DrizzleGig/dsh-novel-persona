// Adapted from dsh-novel-character/lib/import/epub.mjs (MIT, same workspace).
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { countWords, normalizeText } from "./text.mjs";
import { assertZipSafe } from "./zip-safe.mjs";

/**
 * Minimal EPUB parser: container.xml → OPF → spine → XHTML text.
 * No scripts, no external resources; text only.
 * @param {Uint8Array} buffer
 */
export function parseEpub(buffer) {
  const raw = toU8(buffer);
  assertZipSafe(raw);
  const files = unzipSync(raw);
  const containerFile = files["META-INF/container.xml"];
  let opfPath = "";
  if (containerFile) {
    const container = strFromU8(containerFile);
    opfPath = container.match(/full-path\s*=\s*"([^"]+)"/i)?.[1] ?? "";
  }
  if (!opfPath) {
    opfPath = Object.keys(files).find((name) => name.toLowerCase().endsWith(".opf")) ?? "";
  }
  if (!opfPath || !files[opfPath]) {
    throw Object.assign(new Error("EPUB 里没有找到 OPF 包文件。"), { code: "unsupported-format" });
  }

  const opf = strFromU8(files[opfPath]);
  const base = path.posix.dirname(opfPath);
  const items = new Map();
  for (const match of opf.matchAll(/<item\b([^>]*)\/?>/gi)) {
    const attrs = parseAttrs(match[1]);
    if (attrs.id && attrs.href) {
      items.set(attrs.id, {
        href: decodeURIComponent(attrs.href),
        mediaType: attrs["media-type"] ?? "",
      });
    }
  }
  const spine = [...opf.matchAll(/<itemref\b([^>]*)\/?>/gi)]
    .map((match) => parseAttrs(match[1]).idref)
    .filter(Boolean);
  const order = spine.length
    ? spine
    : [...items.entries()].filter(([, item]) => /xhtml|html/i.test(item.mediaType)).map(([id]) => id);

  const chapters = [];
  for (const id of order) {
    const item = items.get(id);
    if (!item) continue;
    if (item.mediaType && !/xhtml|html/i.test(item.mediaType)) continue;
    const file = resolveZipPath(files, base, item.href);
    if (!file) continue;
    const html = strFromU8(file);
    const text = stripHtml(html);
    if (!text) continue;
    chapters.push({
      index: chapters.length + 1,
      title: htmlTitle(html) || `第 ${chapters.length + 1} 章`,
      text,
      wordCount: countWords(text),
    });
  }
  if (!chapters.length) {
    throw Object.assign(new Error("EPUB 里没有解析出可读正文。"), { code: "empty-text" });
  }
  const title =
    decodeEntities(opf.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i)?.[1] ?? "").trim() ||
    htmlTitle(opf) ||
    chapters[0].title ||
    "未命名作品";
  return { title, chapters };
}

/**
 * Minimal DOCX parser: word/document.xml → paragraphs → text.
 * @param {Uint8Array} buffer
 */
export function parseDocx(buffer) {
  const raw = toU8(buffer);
  assertZipSafe(raw);
  const files = unzipSync(raw);
  const doc = files["word/document.xml"];
  if (!doc) throw Object.assign(new Error("DOCX 里没有 word/document.xml。"), { code: "unsupported-format" });
  const xml = strFromU8(doc);
  const paragraphs = xml
    .split(/<\/w:p>/i)
    .map((paragraph) =>
      [...paragraph.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi)].map((match) => decodeEntities(match[1])).join(""),
    )
    .map((text) => text.trim())
    .filter(Boolean);
  const text = normalizeText(paragraphs.join("\n\n"));
  if (!text) throw Object.assign(new Error("DOCX 里没有可读正文。"), { code: "empty-text" });
  const core = files["docProps/core.xml"] ? strFromU8(files["docProps/core.xml"]) : "";
  const title = (core.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i)?.[1] ?? "").trim() || paragraphs[0]?.slice(0, 40) || "未命名作品";
  return { title: decodeEntities(title), text };
}

/** @param {Uint8Array | ArrayBuffer} value */
function toU8(value) {
  return value instanceof Uint8Array ? value : new Uint8Array(value);
}

/** @param {Record<string, Uint8Array>} files @param {string} base @param {string} href */
function resolveZipPath(files, base, href) {
  const joined = path.posix.normalize(path.posix.join(base, href)).replace(/^\.\//, "");
  return files[joined] ?? files[href] ?? null;
}

/** @param {string} tag */
function parseAttrs(tag) {
  const attrs = {};
  for (const match of tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) attrs[match[1]] = match[2];
  return attrs;
}

/** @param {string} html */
function stripHtml(html) {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<head[\s\S]*?<\/head>/gi, "")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  text = decodeEntities(text);
  return normalizeText(text);
}

/** @param {string} html */
function htmlTitle(html) {
  const heading =
    html.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i)?.[1] ??
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ??
    "";
  return decodeEntities(heading.replace(/<[^>]+>/g, "")).trim().slice(0, 120);
}

/** @param {string} value */
function decodeEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeChar(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeChar(parseInt(dec, 10)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'");
}

/** @param {number} code */
function safeChar(code) {
  try {
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  } catch {
    return "";
  }
}
