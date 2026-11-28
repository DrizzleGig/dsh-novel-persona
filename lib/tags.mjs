import fs from "node:fs";
import { fail } from "./core/errors.mjs";
import { newId } from "./core/ids.mjs";
import { TAG_DIMENSIONS } from "./schema.mjs";

const PACK_URL = new URL("../data/tags/zh-core.json", import.meta.url);
let cachedPack = null;

export function builtinPack() {
  if (!cachedPack) {
    const raw = fs.readFileSync(PACK_URL, "utf8");
    cachedPack = JSON.parse(raw);
  }
  return cachedPack;
}

export function allBuiltinTags() {
  return builtinPack().tags;
}

/**
 * @param {{ dimension?: string; q?: string; ids?: string[] }} [options]
 */
export function listTags(options = {}) {
  const dimension = options.dimension && TAG_DIMENSIONS.includes(options.dimension) ? options.dimension : "";
  const q = String(options.q || "").trim().toLowerCase();
  const ids = Array.isArray(options.ids) ? new Set(options.ids.map(String)) : null;
  return allBuiltinTags().filter((tag) => {
    if (dimension && tag.dimension !== dimension) return false;
    if (ids && !ids.has(tag.id)) return false;
    if (!q) return true;
    const haystack = [tag.label, tag.summary, ...(tag.aliases || []), ...(tag.markers || [])].join(" ").toLowerCase();
    return haystack.includes(q);
  });
}

/** @param {string} id */
export function getTag(id) {
  const tag = allBuiltinTags().find((item) => item.id === id);
  if (!tag) fail("not-found", `标签不存在：${id}`);
  return tag;
}

/** @param {string[]} ids */
export function tagsByIds(ids) {
  const set = new Set((ids || []).map(String));
  return allBuiltinTags().filter((tag) => set.has(tag.id));
}

/**
 * @param {any} raw
 * @param {string} [source]
 */
export function normalizeCustomTag(raw, source = "custom") {
  const tag = raw && typeof raw === "object" ? { ...raw } : {};
  const label = String(tag.label || "").trim();
  if (!label) fail("tag-pack-invalid", "自定义标签缺 label。");
  const dimension = TAG_DIMENSIONS.includes(tag.dimension) ? tag.dimension : "temperament";
  return {
    id: tag.id ? assertTagId(tag.id) : newId("custom"),
    label: label.slice(0, 40),
    aliases: (Array.isArray(tag.aliases) ? tag.aliases : []).map((v) => String(v).trim()).filter(Boolean).slice(0, 20),
    dimension,
    summary: String(tag.summary || "").slice(0, 500) || `${label}（自定义标签）`,
    markers: stringList(tag.markers, 12),
    craft: stringList(tag.craft, 12),
    pitfalls: stringList(tag.pitfalls, 12),
    incompatible: stringList(tag.incompatible, 30),
    synergies: stringList(tag.synergies, 30),
    archetypes: stringList(tag.archetypes, 20),
    source,
    version: 1,
  };
}

/**
 * @param {any} rawPack
 * @returns {{ packId: string; name: string; version: number; license: string; tags: any[] }}
 */
export function normalizeTagPack(rawPack) {
  const pack = rawPack && typeof rawPack === "object" ? rawPack : {};
  const tags = Array.isArray(pack.tags) ? pack.tags.map((tag) => normalizeCustomTag(tag, "custom")) : [];
  if (!tags.length) fail("tag-pack-invalid", "标签包没有 tags。");
  const ids = new Set();
  for (const tag of tags) {
    if (ids.has(tag.id)) fail("tag-pack-invalid", `标签包 id 重复：${tag.id}`);
    ids.add(tag.id);
  }
  return {
    schemaVersion: 1,
    packId: String(pack.packId || `pack-${Date.now()}`).slice(0, 80),
    name: String(pack.name || "自定义标签包").slice(0, 120),
    version: Math.max(1, Number(pack.version) || 1),
    license: String(pack.license || "author-supplied").slice(0, 80),
    tags,
  };
}

/** @param {string[]} ids */
export function describeTags(ids) {
  return tagsByIds(ids).map((tag) => ({
    id: tag.id,
    label: tag.label,
    dimension: tag.dimension,
    summary: tag.summary,
  }));
}

/** Tag ids use dots (temperament.01), unlike project/card ids. */
function assertTagId(value) {
  const id = String(value || "").trim();
  if (!/^[A-Za-z0-9_-]{1,40}(?:\.[A-Za-z0-9_-]{1,40})*$/.test(id)) {
    fail("tag-pack-invalid", `标签 id 不合法：${id}`);
  }
  return id;
}

/** @param {string[] | undefined} value @param {number} max */
function stringList(value, max) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || "").trim()).filter(Boolean).slice(0, max);
}
