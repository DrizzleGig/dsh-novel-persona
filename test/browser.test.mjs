import test from "node:test";
import assert from "node:assert/strict";
import { assertBrowserUrl, assertPublicUrl, browserSearchEngines, buildSearchUrl } from "../lib/browser-cdp.mjs";

test("buildSearchUrl encodes queries for each engine", () => {
  assert.equal(buildSearchUrl("bing", "冷静 护短"), "https://www.bing.com/search?q=%E5%86%B7%E9%9D%99%20%E6%8A%A4%E7%9F%AD");
  assert.match(buildSearchUrl("qidian", "剑来"), /qidian\.com\/search\?kw=/);
  assert.ok(browserSearchEngines().includes("jjwxc"));
  assert.throws(() => buildSearchUrl("wrong", "x"), /不支持/);
});

test("browser URL guard blocks localhost/private/file", () => {
  assert.equal(assertBrowserUrl("https://example.com/a"), "https://example.com/a");
  assert.equal(assertBrowserUrl("about:blank"), "about:blank");
  assert.throws(() => assertBrowserUrl("http://127.0.0.1:9222"), /内网/);
  assert.throws(() => assertBrowserUrl("http://10.0.0.2/a"), /内网/);
  assert.throws(() => assertBrowserUrl("http://[::1]/a"), /内网/);
  assert.throws(() => assertBrowserUrl("http://[::ffff:127.0.0.1]/a"), /内网/);
  assert.throws(() => assertBrowserUrl("http://[fd00::1]/a"), /内网/);
  assert.throws(() => assertBrowserUrl("http://[fe80::1]/a"), /内网/);
  assert.throws(() => assertBrowserUrl("http://localhost./a"), /内网/);
  assert.throws(() => assertBrowserUrl("file:///C:/x"), /http/);
  assert.throws(() => assertBrowserUrl("not-a-url"), /不合法/);
});

test("assertPublicUrl rejects localhost before navigation", async () => {
  await assert.rejects(() => assertPublicUrl("https://localhost./a"), /内网/);
  await assert.rejects(() => assertPublicUrl("http://[::1]/a"), /内网/);
});
