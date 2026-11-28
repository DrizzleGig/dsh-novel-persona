// Adapted from dsh-novel-character/lib/import/text.mjs (MIT, same workspace).
// Kept local so dsh-novel-persona never imports another plugin at runtime.
import { fail } from "../core/errors.mjs";

const CHAPTER_RE =
  /^(?:第\s*[0-9０-９一二三四五六七八九十百千万零两]+\s*[章节回卷部篇]|卷\s*[0-9０-９一二三四五六七八九十百千万零两]+|Chapter\s+\d+|序章|楔子|引子|尾声|后记|番外(?:\s*[0-9０-９一二三四五六七八九十百千万零两]+)?)/i;

/**
 * Decode a novel file buffer.
 * Order: BOM → explicit hint → strict UTF-8 → GB18030.
 * @param {Uint8Array} buffer
 * @param {"auto" | "utf8" | "utf-8" | "gb18030" | "gbk" | "utf16le" | "utf-16le" | "utf16be" | "utf-16be"} [hint]
 * @returns {{ text: string; encoding: string }}
 */
export function decodeText(buffer, hint = "auto") {
  if (!(buffer instanceof Uint8Array) || buffer.length === 0) {
    fail("empty-text", "文件是空的。");
  }

  if (hint && hint !== "auto") {
    const normalizedHint = hint.toLowerCase();
    const encoding = normalizedHint === "utf8" ? "utf-8" : normalizedHint === "gbk" ? "gb18030" : normalizedHint;
    try {
      return { text: stripBom(new TextDecoder(encoding, { fatal: true }).decode(buffer)), encoding };
    } catch {
      fail("encoding-required", `按 ${hint} 解码失败；请换一种编码重试（UTF-8 / GB18030 / UTF-16）。`);
    }
  }

  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { text: stripBom(new TextDecoder("utf-8").decode(buffer)), encoding: "utf-8" };
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return { text: stripBom(new TextDecoder("utf-16le").decode(buffer)), encoding: "utf-16le" };
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return { text: stripBom(new TextDecoder("utf-16be").decode(buffer)), encoding: "utf-16be" };
  }

  try {
    return { text: stripBom(new TextDecoder("utf-8", { fatal: true }).decode(buffer)), encoding: "utf-8" };
  } catch {
    // Chinese web novels are commonly GBK/GB18030 and have no BOM.
    const text = stripBom(new TextDecoder("gb18030").decode(buffer));
    const replacement = (text.match(/\uFFFD/g) || []).length;
    if (replacement > Math.max(5, text.length * 0.005)) {
      fail("encoding-required", "无法可靠识别编码；请手动选择 UTF-8 / GB18030 / UTF-16。");
    }
    return { text, encoding: "gb18030" };
  }
}

/**
 * @param {string} text
 * @returns {string}
 */
export function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * @param {string} text
 * @returns {string}
 */
export function normalizeText(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * @param {string} line
 * @returns {boolean}
 */
export function isChapterHeading(line) {
  const t = line.trim();
  if (!t || t.length > 50) return false;
  if (t.includes("。") || t.includes("”") || t.includes("’")) return false;
  return CHAPTER_RE.test(t);
}

/**
 * Split a novel into chapters.
 * - Uses chapter headings when at least two are found.
 * - Otherwise falls back to paragraph blocks of about `targetChars`.
 * @param {string} raw
 * @param {{ targetChars?: number }} [options]
 * @returns {{ index: number; title: string; text: string; wordCount: number }[]}
 */
export function splitChapters(raw, options = {}) {
  const text = normalizeText(raw);
  if (!text) fail("empty-text", "正文是空的。");
  const targetChars = Math.max(1200, Math.min(12000, options.targetChars ?? 4000));
  const lines = text.split("\n");
  const headingIndexes = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (isChapterHeading(lines[i])) headingIndexes.push(i);
  }

  /** @type {{ title: string; text: string }[]} */
  const chunks = [];
  if (headingIndexes.length >= 2) {
    const preface = lines.slice(0, headingIndexes[0]).join("\n").trim();
    if (preface) chunks.push({ title: "前言", text: preface });
    for (let i = 0; i < headingIndexes.length; i += 1) {
      const start = headingIndexes[i];
      const end = i + 1 < headingIndexes.length ? headingIndexes[i + 1] : lines.length;
      const title = lines[start].trim().replace(/^正文\s*/, "");
      const body = lines.slice(start + 1, end).join("\n").trim();
      if (body) chunks.push({ title, text: body });
    }
  } else {
    chunks.push(...splitByLength(text, targetChars));
  }

  return chunks
    .filter((chunk) => chunk.text.trim())
    .map((chunk, i) => ({
      index: i + 1,
      title: chunk.title,
      text: chunk.text,
      wordCount: countWords(chunk.text),
    }));
}

/**
 * @param {string} text
 * @param {number} targetChars
 * @returns {{ title: string; text: string }[]}
 */
function splitByLength(text, targetChars) {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  /** @type {{ title: string; text: string }[]} */
  const chunks = [];
  let buffer = "";
  let index = 1;
  const flush = () => {
    if (!buffer.trim()) return;
    chunks.push({ title: `第 ${index} 节`, text: buffer.trim() });
    buffer = "";
    index += 1;
  };
  for (const paragraph of paragraphs) {
    if (buffer && buffer.length + paragraph.length + 2 > targetChars) flush();
    if (paragraph.length > targetChars * 2) {
      for (let offset = 0; offset < paragraph.length; offset += targetChars) {
        const piece = paragraph.slice(offset, offset + targetChars);
        if (buffer) flush();
        buffer = piece;
        flush();
      }
      continue;
    }
    buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
  }
  flush();
  return chunks.length ? chunks : [{ title: "第 1 节", text }];
}

/**
 * @param {string} text
 * @returns {number}
 */
export function countWords(text) {
  return (text.match(/[^\s]/g) || []).length;
}

/**
 * @param {string} text
 * @returns {string}
 */
export function safeTitle(text) {
  return String(text ?? "").replace(/[\r\n\t]/g, " ").trim().slice(0, 120);
}
