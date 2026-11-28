import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { parseFileBuffer, readNovelFile, scanNovelFolder } from "../lib/import/index.mjs";

test("parse TXT and split chapters", () => {
  const text = "第1章 雨夜\n沈砚说道：“随你。”\n第2章 旧事\n阿沅问道：“你冷吗？”";
  const result = parseFileBuffer({ buffer: Buffer.from(text, "utf8"), fileName: "book.txt" });
  assert.equal(result.format, "txt");
  assert.equal(result.chapters.length, 2);
  assert.match(result.chapters[0].title, /第1章/);
  assert.ok(result.hash.length === 64);
});

test("parse Markdown and keep title fallback", () => {
  const result = parseFileBuffer({ buffer: Buffer.from("# 一\n正文\n\n# 二\n正文二", "utf8"), fileName: "草稿.md" });
  assert.equal(result.title, "草稿");
  assert.equal(result.format, "md");
  assert.ok(result.chapters.length >= 1);
});

test("parse DOCX from a minimal zip", () => {
  const xml = `<w:document><w:body><w:p><w:r><w:t>第1章</w:t></w:r></w:p><w:p><w:r><w:t>沈砚说道：“随你。”</w:t></w:r></w:p></w:body></w:document>`;
  const bytes = zipSync({
    "word/document.xml": strToU8(xml),
    "docProps/core.xml": strToU8("<core><dc:title>测试书</dc:title></core>"),
  });
  const result = parseFileBuffer({ buffer: Buffer.from(bytes), fileName: "book.docx" });
  assert.equal(result.format, "docx");
  assert.ok(result.chapters.length >= 1);
  assert.match(result.chapters[0].text, /沈砚/);
});

test("unsupported extension fails with a stable code", () => {
  assert.throws(() => parseFileBuffer({ buffer: Buffer.from("x"), fileName: "book.pdf" }), /不支持|unsupported/);
});

test("folder scan skips unsupported/empty files and reports them", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-folder-"));
  await fs.writeFile(path.join(dir, "a.txt"), "第1章\n正文", "utf8");
  await fs.writeFile(path.join(dir, "b.md"), "# 标题\n正文", "utf8");
  await fs.writeFile(path.join(dir, "bad.bin"), "x", "utf8");
  await fs.writeFile(path.join(dir, "empty.txt"), "", "utf8");
  const plan = await scanNovelFolder(dir, { recursive: true });
  assert.equal(plan.files.length, 2);
  assert.ok(plan.skipped.some((item) => item.path.endsWith("bad.bin")));
  assert.ok(plan.skipped.some((item) => item.path.endsWith("empty.txt")));
});

test("readNovelFile reads only a regular supported file", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "persona-read-"));
  const file = path.join(dir, "a.txt");
  await fs.writeFile(file, "hello", "utf8");
  const result = await readNovelFile(file);
  assert.equal(result.fileName, "a.txt");
  await assert.rejects(() => readNovelFile(path.join(dir, "missing.txt")), /不是可读/);
});
