/**
 * Text helpers shared by import, extraction, evidence checks and tests.
 */

/**
 * @param {string} text
 * @returns {number}
 */
export function countWords(text) {
  const value = String(text || "");
  const cjk = (value.match(/[\u3400-\u9fff]/g) || []).length;
  const words = (value.match(/[A-Za-z0-9]+/g) || []).length;
  return cjk + words;
}

/**
 * @param {string} text
 * @param {number} max
 * @returns {string}
 */
export function truncate(text, max) {
  const value = String(text || "");
  const limit = Math.max(1, Number(max) || 1);
  return value.length <= limit ? value : `${value.slice(0, limit)}…`;
}

/**
 * Normalize for substring/evidence matching: whitespace, full-width, case.
 * @param {string} text
 * @returns {string}
 */
export function normalizeForMatch(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u3000\t ]+/g, " ")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[，]/g, ",")
    .replace(/[。]/g, ".")
    .replace(/[！]/g, "!")
    .replace(/[？]/g, "?")
    .replace(/[：]/g, ":")
    .replace(/[；]/g, ";")
    .replace(/[（]/g, "(")
    .replace(/[）]/g, ")")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * @param {string} quote
 * @param {string} source
 * @returns {boolean}
 */
export function containsQuote(quote, source) {
  const q = normalizeForMatch(quote);
  const s = normalizeForMatch(source);
  return Boolean(q) && q.length >= 4 && s.includes(q);
}

/**
 * 8-gram overlap ratio between candidate and any source text.
 * @param {string} candidate
 * @param {string[]} sources
 * @param {number} [n]
 * @returns {number} 0..1
 */
export function ngramOverlap(candidate, sources, n = 8) {
  const c = normalizeForMatch(candidate).replace(/[^\p{L}\p{N}]/gu, "");
  if (c.length < n) return 0;
  const grams = new Set();
  for (let i = 0; i <= c.length - n; i += 1) grams.add(c.slice(i, i + n));
  if (!grams.size) return 0;
  let maximum = 0;
  for (const source of sources || []) {
    const s = normalizeForMatch(source).replace(/[^\p{L}\p{N}]/gu, "");
    if (s.length < n) continue;
    let hits = 0;
    const seen = new Set();
    for (let i = 0; i <= s.length - n; i += 1) {
      const gram = s.slice(i, i + n);
      if (grams.has(gram) && !seen.has(gram)) {
        seen.add(gram);
        hits += 1;
      }
    }
    maximum = Math.max(maximum, hits / grams.size);
    if (maximum === 1) break;
  }
  return maximum;
}

/**
 * @param {string} raw
 * @returns {string}
 */
export function stripCodeFence(raw) {
  const text = String(raw || "").trim();
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : text;
}

/**
 * Extract the first JSON object/array from a model reply.
 * @param {string} raw
 * @returns {unknown}
 */
export function parseJsonLoose(raw) {
  const text = stripCodeFence(raw);
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }
    const aStart = text.indexOf("[");
    const aEnd = text.lastIndexOf("]");
    if (aStart >= 0 && aEnd > aStart) {
      return JSON.parse(text.slice(aStart, aEnd + 1));
    }
    throw new Error("模型没有返回可解析的 JSON。");
  }
}

/**
 * @param {string} title
 * @returns {string}
 */
export function safeTitle(title) {
  const value = String(title || "").replace(/\s+/g, " ").trim();
  return value.slice(0, 120) || "未命名作品";
}
