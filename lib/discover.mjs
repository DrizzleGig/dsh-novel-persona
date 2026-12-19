import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";

const TRUSTED_DOMAINS = [
  "qidian.com",
  "jjwxc.net",
  "fanqienovel.com",
  "zhihu.com",
  "douban.com",
  "baike.baidu.com",
  "wikipedia.org",
  "gutenberg.org",
  "openlibrary.org",
];

/**
 * Build 2–3 human-readable queries from selected tags. No manuscript text.
 * @param {{ tags?: any[]; genre?: string; extra?: string }} input
 */
export function buildQueries(input = {}) {
  const labels = (input.tags || []).map((tag) => (typeof tag === "string" ? tag : tag.label)).map((label) => String(label || "").trim()).filter(Boolean);
  const picked = [...new Set(labels)].slice(0, 4);
  const freeQuery = String(input.query || "").trim();
  if (!picked.length && !freeQuery) fail("bad-args", "至少选 1 个标签或输入检索词。");
  if (!picked.length) {
    return [
      freeQuery,
      `${freeQuery} 小说 人物 人设`,
    ].map((query) => query.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 2);
  }
  const genre = String(input.genre || "").trim();
  const extra = String(input.extra || "").trim();
  const core = picked.join(" ");
  const queries = [
    `${core} 主角 小说 人设`,
    `${picked.slice(0, 3).join(" ")} 网文 推荐`,
  ];
  if (genre || extra || freeQuery) queries.unshift([genre, extra, freeQuery, core, "角色分析"].filter(Boolean).join(" "));
  return [...new Set(queries.map((query) => query.replace(/\s+/g, " ").trim()).filter(Boolean))].slice(0, 3);
}

/**
 * @param {{ search: (request: { query: string; maxResults?: number }) => Promise<any> } | undefined} web
 * @param {string} query
 * @param {number} [maxResults]
 */
export async function searchWeb(web, query, maxResults = 8) {
  if (!web || typeof web.search !== "function") {
    fail("web-unavailable", "当前宿主没有挂载联网搜索服务；仍可用本地标签/导入文本生成草稿。");
  }
  try {
    const result = await web.search({ query: String(query), maxResults: Math.max(1, Math.min(10, Number(maxResults) || 8)) });
    return {
      content: typeof result?.content === "string" ? result.content : "",
      sources: Array.isArray(result?.sources) ? result.sources.map(normalizeSource).filter(Boolean) : [],
      truncated: Boolean(result?.truncated),
    };
  } catch (error) {
    fail("web-failed", `联网检索失败：${error?.message ?? error}`);
  }
}

/**
 * @param {any} raw
 */
export function normalizeSource(raw) {
  const url = String(raw?.url || "").trim();
  if (!/^https?:\/\//i.test(url)) return null;
  return {
    url: normalizeUrl(url),
    title: String(raw?.title || "").trim().slice(0, 300),
    snippet: String(raw?.snippet || raw?.summary || "").replace(/\s+/g, " ").trim().slice(0, 600),
    publishedAt: raw?.publishedAt ? String(raw.publishedAt).slice(0, 40) : "",
    kindGuess: guessKind(url),
  };
}

/** @param {string} url */
export function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) {
      if (/^(utm_|spm|from|source|ref|fbclid|gclid)/i.test(key)) parsed.searchParams.delete(key);
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return String(url || "");
  }
}

/** @param {string} url */
function guessKind(url) {
  const value = url.toLowerCase();
  if (/\/book\/|\/novel\/|\/read\//.test(value)) return "作品页";
  if (/baike|wikipedia/.test(value)) return "百科";
  if (/zhihu|douban|jjwxc|qidian|fanqie/.test(value)) return "书评/讨论";
  return "网页";
}

/**
 * Merge multiple query result sets, dedupe by normalized URL.
 * @param {{ query: string; result: { sources: any[]; truncated?: boolean } }[]} runs
 */
export function mergeSources(runs) {
  const map = new Map();
  for (const run of runs || []) {
    for (const source of run.result?.sources || []) {
      const key = source.url;
      if (!map.has(key)) {
        map.set(key, { ...source, queries: [run.query], seen: 1 });
      } else {
        const existing = map.get(key);
        existing.seen += 1;
        if (!existing.snippet && source.snippet) existing.snippet = source.snippet;
        if (!existing.queries.includes(run.query)) existing.queries.push(run.query);
      }
    }
  }
  return [...map.values()];
}

/**
 * @param {any[]} sources
 * @param {any[]} tags
 */
export function rankSources(sources, tags) {
  const labels = (tags || []).map((tag) => (typeof tag === "string" ? tag : tag.label)).map(String);
  return [...sources].map((source) => {
    const haystack = `${source.title || ""} ${source.snippet || ""}`.toLowerCase();
    let score = 0;
    for (const label of labels) if (label && haystack.includes(label.toLowerCase())) score += 3;
    if (TRUSTED_DOMAINS.some((domain) => source.url.includes(domain))) score += 2;
    if (source.snippet) score += 1;
    if (source.seen > 1) score += 1;
    if (source.publishedAt) score += 0.5;
    return { ...source, score };
  }).sort((a, b) => b.score - a.score);
}

/** @param {string[]} queries @param {any[]} tags */
export function searchCacheKey(queries, tags, projectId = "", maxResults = 8) {
  const tagIds = (tags || []).map(tag => typeof tag === "string" ? tag : tag.id || tag.label);
  return JSON.stringify([projectId, maxResults, queries, tagIds.sort()]);
}

/**
 * @param {import("./store.mjs").PersonaStore} store
 * @param {string} key
 * @param {number} ttlHours
 */
export async function findCachedSearch(store, key, ttlHours = 24) {
  const files = await store.listJsonFiles("search");
  for (const file of files) {
    const value = await store.readJson(file, null);
    if (!value || value.cacheKey !== key) continue;
    const age = Date.now() - Date.parse(value.createdAt || 0);
    if (Number.isFinite(age) && age <= ttlHours * 3600_000) return value;
  }
  return null;
}

/**
 * @param {{ store: import("./store.mjs").PersonaStore; web: any; projectId?: string; tags?: any[]; genre?: string; extra?: string; maxResults?: number; ttlHours?: number }} input
 */
export async function discover(input) {
  const queries = buildQueries({ tags: input.tags, query: input.query, genre: input.genre, extra: input.extra }).slice(0, 2);
  const maxResults = Math.max(1, Math.min(10, Number(input.maxResults) || 8));
  const cacheKey = searchCacheKey(queries, input.tags || [], input.projectId, maxResults);
  const cached = input.ttlHours === 0 ? null : await findCachedSearch(input.store, cacheKey, Number(input.ttlHours) || 24);
  if (cached) return { ...cached, cached: true };

  const runs = [];
  for (const query of queries) {
    runs.push({ query, result: await searchWeb(input.web, query, maxResults) });
  }
  const sources = rankSources(mergeSources(runs), input.tags || []).slice(0, 24);
  const search = {
    schemaVersion: 1,
    searchId: newId("sr"),
    projectId: input.projectId ? String(input.projectId) : "",
    tags: (input.tags || []).map((tag) => (typeof tag === "string" ? tag : tag.id || tag.label)).map(String),
    queries,
    cacheKey,
    createdAt: new Date().toISOString(),
    status: sources.length ? "ok" : "partial",
    sources,
    content: runs.map((run) => run.result.content).filter(Boolean).join("\n\n").slice(0, 4000),
  };
  await input.store.saveSearch(search);
  return { ...search, cached: false };
}
