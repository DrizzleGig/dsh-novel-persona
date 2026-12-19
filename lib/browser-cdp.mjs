import fs from "node:fs/promises";
import path from "node:path";
import http from "node:http";
import net from "node:net";
import dns from "node:dns/promises";
import { execFile, spawn } from "node:child_process";
import { fail } from "./core/errors.mjs";

const BROWSER_SESSION = "browser/session.json";
const ACTIVE_PROXIES = new Map();

const SEARCH_ENGINES = {
  bing: "https://www.bing.com/search?q=",
  baidu: "https://www.baidu.com/s?wd=",
  qidian: "https://www.qidian.com/search?kw=",
  jjwxc: "https://www.jjwxc.net/search.php?kw=",
  fanqie: "https://fanqienovel.com/search?query=",
  zhihu: "https://www.zhihu.com/search?type=content&q=",
};

const BROWSER_CANDIDATES = [
  process.env.DSH_BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean);

export function buildSearchUrl(engine, query) {
  const id = String(engine || "bing").toLowerCase();
  const base = SEARCH_ENGINES[id];
  if (!base) fail("bad-args", `不支持的浏览器检索源：${engine}；可用：${Object.keys(SEARCH_ENGINES).join("/")}`);
  return `${base}${encodeURIComponent(String(query || "").trim())}`;
}

export function browserSearchEngines() {
  return Object.keys(SEARCH_ENGINES);
}

/** @returns {Promise<string>} */
export async function detectBrowserPath() {
  for (const candidate of BROWSER_CANDIDATES) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      /* try next */
    }
  }
  fail("browser-unavailable", "找不到 Edge/Chrome；可设置 DSH_BROWSER_PATH 指向浏览器可执行文件。");
}

/**
 * Launch a persistent-profile browser with CDP. Login state (cookies) lives in
 * .dsh-novel-persona/browser/profile; the plugin never stores passwords.
 */
function requireWebSocket() {
  if (typeof globalThis.WebSocket !== "function") {
    fail("browser-unavailable", "此运行环境缺少 WebSocket，无法启动浏览器抓取。可手动回填链接和摘要。");
  }
}

export async function launchBrowser(input) {
  requireWebSocket();
  const dir = path.resolve(input.dir);
  const profile = path.join(dir, ".dsh-novel-persona", "browser", "profile");
  await fs.mkdir(profile, { recursive: true });
  const browserPath = input.browserPath || await detectBrowserPath();
  const headless = input.headless === true;
  let port = Number(input.port) || 9300 + Math.floor(Math.random() * 500);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (!(await findPortOwnerPid(port))) break;
    port = 9300 + Math.floor(Math.random() * 500);
  }
  const url = String(input.url || "about:blank");
  assertBrowserUrl(url);
  if (url !== "about:blank") await assertPublicUrl(url);
  let proxy = ACTIVE_PROXIES.get(dir);
  if (!proxy) {
    proxy = await startPublicProxy();
    ACTIVE_PROXIES.set(dir, proxy);
  }
  const args = [
    `--remote-debugging-port=${port}`,
    "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${profile}`,
    `--proxy-server=http://127.0.0.1:${proxy.port}`,
    "--proxy-bypass-list=<-loopback>",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-quic",
    ...(headless ? ["--headless=new", "--disable-gpu"] : []),
    url,
  ];
  const child = spawn(browserPath, args, {
    detached: true,
    stdio: "ignore",
    windowsHide: headless,
  });
  let spawnError = null;
  child.on("error", (error) => { spawnError = error; });
  child.unref();
  try {
    await waitForPort(port, 20_000);
  } catch (error) {
    if (spawnError) fail("browser-unavailable", `浏览器启动失败：${spawnError.message}`);
    throw error;
  }
  if (spawnError) fail("browser-unavailable", `浏览器启动失败：${spawnError.message}`);
  const ownerPid = await waitForPortOwner(port, 3000);
  if (!ownerPid) fail("browser-unavailable", `无法确认 CDP 端口 ${port} 的归属进程。`);
  const ownerCommand = await readProcessCommandLine(ownerPid);
  const ownerExe = path.basename(browserPath).toLowerCase();
  if (!ownerCommand || !ownerCommand.toLowerCase().includes(profile.toLowerCase()) || !ownerCommand.toLowerCase().includes(ownerExe)) {
    fail("browser-unavailable", `CDP 端口 ${port} 被其他浏览器进程占用；未建立会话。`);
  }
  const session = {
    pid: ownerPid,
    port,
    profile,
    proxyPort: proxy.port,
    browserPath,
    headless,
    startedAt: new Date().toISOString(),
  };
  await saveSession(dir, session);
  return session;
}

/** @param {string} dir */
export async function readBrowserSession(dir) {
  try {
    const raw = await fs.readFile(path.join(dir, ".dsh-novel-persona", BROWSER_SESSION), "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** @param {string} dir @param {any} session */
async function saveSession(dir, session) {
  const file = path.join(dir, ".dsh-novel-persona", BROWSER_SESSION);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(session, null, 2)}\n`, "utf8");
}

/** @param {string} dir */
export async function stopBrowser(dir) {
  const session = await readBrowserSession(dir);
  if (!session) return { stopped: false, reason: "没有浏览器会话" };
  const alive = await isPortAlive(session.port);
  if (alive) {
    const ownerPid = await findPortOwnerPid(session.port);
    if (!ownerPid || Number(ownerPid) !== Number(session.pid)) {
      return { stopped: false, reason: "CDP 端口归属已变化；为避免关闭其他浏览器，未执行关闭。" };
    }
    const commandLine = await readProcessCommandLine(session.pid);
    const profile = String(session.profile || "").toLowerCase();
    const exe = path.basename(String(session.browserPath || "")).toLowerCase();
    if (!commandLine || !profile || !commandLine.toLowerCase().includes(profile) || (exe && !commandLine.toLowerCase().includes(exe))) {
      return { stopped: false, reason: "无法确认该 CDP 端口属于本插件的浏览器配置；为避免关闭其他浏览器，未执行关闭。请手动关闭窗口。" };
    }
    try {
      await cdpBrowserClose(session.port);
    } catch {
      /* fall through to the identity check */
    }
    const down = await waitForPortDown(session.port, 5000);
    if (!down) {
      return { stopped: false, reason: "CDP 关闭未确认；为避免误杀无关进程，未执行 taskkill。请手动关闭浏览器窗口。" };
    }
  }
  await fs.rm(path.join(dir, ".dsh-novel-persona", BROWSER_SESSION), { force: true }).catch(() => undefined);
  const proxy = ACTIVE_PROXIES.get(dir);
  if (proxy) {
    ACTIVE_PROXIES.delete(dir);
    await proxy.close().catch(() => undefined);
  }
  return { stopped: true, pid: session.pid };
}

async function waitForPortOwner(port, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const pid = await findPortOwnerPid(port);
    if (pid) return pid;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return findPortOwnerPid(port);
}

async function findPortOwnerPid(port) {  const value = Number(port);
  if (!Number.isInteger(value) || value <= 0) return null;
  if (process.platform !== "win32") {
    return new Promise((resolve) => {
      execFile("lsof", ["-ti", `tcp:${value}`, "-sTCP:LISTEN"], { timeout: 3000 }, (error, stdout) => {
        const pid = error ? 0 : Number(String(stdout || "").trim().split(/\s+/)[0]);
        resolve(Number.isInteger(pid) && pid > 0 ? pid : null);
      });
    });
  }
  return new Promise((resolve) => {
    execFile("netstat", ["-ano", "-p", "tcp"], { timeout: 5000, windowsHide: true }, (error, stdout) => {
      if (error) return resolve(null);
      for (const line of String(stdout || "").split(/\r?\n/)) {
        if (!/LISTENING/i.test(line) || !new RegExp(`:${value}\\s`).test(line)) continue;
        const parts = line.trim().split(/\s+/);
        const pid = Number(parts[parts.length - 1]);
        if (Number.isInteger(pid) && pid > 0) return resolve(pid);
      }
      resolve(null);
    });
  });
}

async function readProcessCommandLine(pid) {
  const id = Number(pid);
  if (!Number.isInteger(id) || id <= 0) return "";
  if (process.platform !== "win32") {
    return new Promise((resolve) => {
      execFile("ps", ["-p", String(id), "-o", "command="], { timeout: 5000 }, (error, stdout) => {
        resolve(error ? "" : String(stdout || "").trim());
      });
    });
  }
  return new Promise((resolve) => {
    execFile("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      `(Get-CimInstance Win32_Process -Filter "ProcessId=${id}").CommandLine`,
    ], { timeout: 5000, windowsHide: true }, (error, stdout) => {
      resolve(error ? "" : String(stdout || "").trim());
    });
  });
}

async function cdpBrowserClose(port) {  const version = await fetchJson(`http://127.0.0.1:${port}/json/version`);
  const wsUrl = version?.webSocketDebuggerUrl;
  if (!wsUrl) throw new Error("CDP browser endpoint missing");
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("CDP close timeout")), 3000);
    ws.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
    ws.addEventListener("error", () => { clearTimeout(timer); reject(new Error("CDP close failed")); }, { once: true });
  });
  try {
    ws.send(JSON.stringify({ id: 1, method: "Browser.close", params: {} }));
    await new Promise((resolve) => setTimeout(resolve, 400));
  } finally {
    try { ws.close(); } catch { /* ignore */ }
  }
}

async function waitForPortDown(port, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (!(await isPortAlive(port))) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return !(await isPortAlive(port));
}

/**
 * Use the persistent profile if a browser is already running; otherwise start
 * one. Headed login windows are reused for capture (cookies are in the profile).
 */
export async function ensureBrowser(input) {
  const dir = path.resolve(input.dir);
  const existing = await readBrowserSession(dir);
  if (existing && await isPortAlive(existing.port)) {
    if (!existing.proxyPort) {
      fail("browser-unavailable", "旧浏览器会话没有受控代理；请先关闭该浏览器窗口，再重新登录。");
    }
    const owner = await findPortOwnerPid(existing.port);
    if (!owner || Number(owner) !== Number(existing.pid)) {
      fail("browser-unavailable", "现有浏览器会话的端口归属已变化；请关闭窗口后重新登录。");
    }
    const commandLine = (await readProcessCommandLine(existing.pid)).toLowerCase();
    const profile = String(existing.profile || "").toLowerCase();
    const exe = path.basename(String(existing.browserPath || "")).toLowerCase();
    const proxyFlag = `127.0.0.1:${existing.proxyPort}`;
    if (!commandLine.includes(profile) || (exe && !commandLine.includes(exe)) || !commandLine.includes(proxyFlag)) {
      fail("browser-unavailable", "现有浏览器会话不是插件受控代理实例；请关闭窗口后重新登录。");
    }
    const current = ACTIVE_PROXIES.get(dir);
    if (!current || current.port !== existing.proxyPort) {
      try {
        const proxy = await startPublicProxy(existing.proxyPort);
        ACTIVE_PROXIES.set(dir, proxy);
      } catch {
        fail("browser-unavailable", "浏览器会话的受控代理已失效；请关闭浏览器窗口后重新登录。");
      }
    }
    return existing;
  }
  return launchBrowser({ ...input, dir, headless: input.headless !== false });
}

/** @param {number} port */
async function isPortAlive(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1200) });
    return response.ok;
  } catch {
    return false;
  }
}

/** @param {number} port @param {number} timeoutMs */
async function waitForPort(port, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await isPortAlive(port)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  fail("browser-unavailable", `浏览器没有在 ${Math.round(timeoutMs / 1000)} 秒内启动（CDP 端口 ${port}）。`);
}

/**
 * Capture one page via CDP. This is a user-triggered single-page read, not a
 * site crawler; it returns text and links, and respects the current login state.
 */
export async function captureUrl(input) {
  requireWebSocket();
  const url = String(input.url || "");
  await assertPublicUrl(url);
  const session = await ensureBrowser({
    dir: input.dir,
    headless: input.headless !== false,
    url: "about:blank",
  });
  const result = await withTimeout(
    cdpCapture(session.port, url, Number(input.waitMs) || 1800),
    45_000,
    "浏览器抓取超时（45 秒）；页面可能要求登录/验证，或站点加载过慢。",
  );
  const finalUrl = result.url || url;
  await assertPublicUrl(finalUrl);
  const text = String(result.text || "");
  return {
    url: finalUrl,
    title: String(result.title || "").slice(0, 300),
    text: text.slice(0, 30_000),
    snippet: text.replace(/\s+/g, " ").trim().slice(0, 800),
    links: Array.isArray(result.links) ? result.links.slice(0, 300) : [],
    needsLogin: /请先登录|扫码登录|登录后(才能|继续)|登录才能|验证码|安全验证|人机验证|登录异常|重新登录/.test(text.slice(0, 2000)),
    session: { port: session.port, profile: session.profile, headless: session.headless },
  };
}

/**
 * Capture a search-engine result page and return candidate links.
 * @param {{ dir: string; engine: string; query: string; headless?: boolean; waitMs?: number }} input
 */
export async function captureSearch(input) {
  const url = buildSearchUrl(input.engine, input.query);
  const page = await captureUrl({ dir: input.dir, url, headless: input.headless, waitMs: input.waitMs });
  const links = page.links
    .map((item) => ({ url: String(item.href || ""), title: String(item.text || "").trim().slice(0, 200) }))
    .filter((item) => /^https?:\/\//i.test(item.url) && item.url !== url)
    .filter((item, index, list) => list.findIndex((other) => other.url === item.url) === index)
    .slice(0, 40);
  return { ...page, searchUrl: url, links };
}

/**
 * Minimal CDP client: open a target, navigate, wait for load, evaluate a
 * text/links extraction expression.
 * @param {number} port @param {string} url @param {number} waitMs
 */
async function cdpCapture(port, url, waitMs) {
  // Open a blank target first, install Fetch interception, then navigate. This
  // avoids navigating to the user URL before the SSRF guard is active.
  const target = await getTarget(port, "about:blank");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  const pending = new Map();
  const dnsCache = new Map();
  let nextId = 1;
  let loadResolve;
  const loaded = new Promise((resolve) => { loadResolve = resolve; });
  let closedError = null;

  const assertRequestPublic = async (raw) => {
    if (!/^https?:/i.test(String(raw || ""))) return;
    let host;
    try { host = new URL(raw).hostname.toLowerCase(); } catch { throw new Error("请求 URL 不合法。"); }
    if (!dnsCache.has(host)) dnsCache.set(host, assertPublicUrl(raw));
    await dnsCache.get(host);
  };

  const send = (method, params = {}) => {
    if (closedError) return Promise.reject(closedError);
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP 命令超时：${method}`));
      }, 15_000);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
  };

  const settleAll = (error) => {
    closedError = error;
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
    loadResolve();
  };
  ws.addEventListener("message", (event) => {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message || "CDP error"));
      else resolve(message.result);
      return;
    }
    if (message.method === "Page.loadEventFired") loadResolve();
    if (message.method === "Fetch.requestPaused") {
      const { requestId, request } = message.params || {};
      void (async () => {
        try {
          await assertRequestPublic(request?.url);
          await send("Fetch.continueRequest", { requestId });
        } catch {
          await send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }).catch(() => undefined);
        }
      })();
    }
  });
  ws.addEventListener("close", () => settleAll(new Error("CDP 连接已关闭")));
  ws.addEventListener("error", () => settleAll(new Error("CDP 连接失败")));
  try {
    await withTimeout(new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", () => reject(new Error("CDP WebSocket 连接失败")), { once: true });
    }), 10_000, "CDP 连接超时。");
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
    const navigation = await send("Page.navigate", { url });
    if (navigation?.errorText) throw new Error(`页面导航失败：${navigation.errorText}`);
    await Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, Math.max(800, waitMs)))]);
    await new Promise((resolve) => setTimeout(resolve, Math.min(3000, waitMs)));
    const evaluated = await send("Runtime.evaluate", {
      expression: `(() => {
        const links = [...document.querySelectorAll('a[href]')].slice(0, 400).map(a => ({ href: a.href, text: (a.innerText || a.textContent || '').trim() }));
        return { url: location.href, title: document.title, text: document.body ? document.body.innerText : '', links };
      })()`,
      returnByValue: true,
    });
    if (evaluated?.exceptionDetails) {
      throw new Error(`页面脚本执行失败：${evaluated.exceptionDetails.text || "unknown"}`);
    }
    const value = evaluated?.result?.value;
    if (!value || typeof value !== "object") throw new Error("CDP 没有返回页面数据（可能被登录/验证页拦截）。");
    return value;
  } finally {
    await send("Fetch.disable").catch(() => undefined);
    try { ws.close(); } catch { /* ignore */ }
    await fetch(`http://127.0.0.1:${port}/json/close/${encodeURIComponent(target.id || "")}`, {
      signal: AbortSignal.timeout(1000),
    }).catch(() => undefined);
  }
}

/** @param {number} port @param {string} url */
async function getTarget(port, url) {
  // Always use a dedicated tab so a logged-in page the user is reading is not
  // navigated away. Do not fall back to an existing page: that could take over
  // the user's current tab.
  try {
    const created = await fetchJson(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
    if (created?.webSocketDebuggerUrl) return created;
  } catch (error) {
    fail("browser-unavailable", `无法新建抓取标签页：${error?.message ?? error}`);
  }
  fail("browser-unavailable", "浏览器没有返回可用的新标签页。");
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error(`CDP HTTP ${response.status}`);
  return response.json();
}

/**
 * A loopback HTTP/CONNECT proxy used by the browser. It resolves each target
 * once, validates every result, and connects only to the validated address.
 * This binds the actual TCP connection to the address we checked (unlike a
 * pre-navigation DNS check, which is vulnerable to rebinding).
 * @param {number} [port]
 */
async function startPublicProxy(port = 0) {
  const sockets = new Set();
  const server = http.createServer((req, res) => {
    let target;
    try {
      target = new URL(req.url);
    } catch {
      res.writeHead(400);
      res.end("bad proxy target");
      return;
    }
    if (!/^https?:$/i.test(target.protocol)) {
      res.writeHead(403);
      res.end("blocked protocol");
      return;
    }
    resolvePublicAddress(target.hostname).then((address) => {
      const upstream = http.request({
        host: address,
        port: Number(target.port) || 80,
        method: req.method,
        path: `${target.pathname}${target.search}`,
        headers: { ...req.headers, host: target.host },
      }, (upstreamRes) => {
        res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
        upstreamRes.pipe(res);
      });
      upstream.on("error", () => {
        if (!res.headersSent) res.writeHead(502);
        res.end("proxy upstream error");
      });
      req.pipe(upstream);
    }).catch(() => {
      res.writeHead(403);
      res.end("blocked private address");
    });
  });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  server.on("connect", (req, clientSocket, head) => {
    let target;
    try {
      target = new URL(`http://${req.url}`);
    } catch {
      clientSocket.destroy();
      return;
    }
    resolvePublicAddress(target.hostname).then((address) => {
      const upstream = net.connect({ host: address, port: Number(target.port) || 443 }, () => {
        clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (head?.length) upstream.write(head);
        upstream.pipe(clientSocket);
        clientSocket.pipe(upstream);
      });
      upstream.on("error", () => clientSocket.destroy());
      clientSocket.on("error", () => upstream.destroy());
    }).catch(() => {
      clientSocket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      clientSocket.destroy();
    });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return {
    port: server.address().port,
    close: async () => {
      server.closeAllConnections?.();
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

async function resolvePublicAddress(rawHost) {
  const host = String(rawHost || "").toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
  if (!host) throw new Error("empty host");
  if (net.isIP(host)) {
    if (isPrivateHost(host)) throw new Error("private address");
    return host;
  }
  const records = await dns.lookup(host, { all: true });
  if (!Array.isArray(records) || !records.length) throw new Error("no DNS records");
  for (const record of records) {
    if (isPrivateHost(record.address)) throw new Error("private DNS answer");
  }
  return records[0].address;
}

export function assertBrowserUrl(raw) {  const value = String(raw || "").trim();
  if (value === "about:blank") return value;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    fail("bad-args", "URL 不合法。");
  }
  if (!/^https?:$/i.test(parsed.protocol)) fail("bad-args", "浏览器只接受 http/https URL。");
  const host = parsed.hostname.toLowerCase();
  if (isPrivateHost(host)) fail("bad-args", "不允许浏览器访问本机/内网 URL。");
  return parsed.toString();
}

/** Resolve the hostname too; a public literal can still resolve to a private IP. */
export async function assertPublicUrl(raw) {
  const value = assertBrowserUrl(raw);
  if (value === "about:blank") fail("bad-args", "外部抓取不允许 about:blank。");
  const host = new URL(value).hostname.toLowerCase();
  if (net.isIP(host)) return value;
  let records;
  try {
    records = await Promise.race([
      dns.lookup(host, { all: true }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("DNS timeout")), 3500)),
    ]);
  } catch (error) {
    fail("bad-args", `域名解析失败：${error?.message ?? error}`);
  }
  if (!Array.isArray(records) || !records.length) fail("bad-args", "域名没有解析结果。");
  for (const record of records) {
    if (isPrivateHost(record.address)) fail("bad-args", `域名解析到内网地址（${record.address}），已拒绝。`);
  }
  return value;
}

function isPrivateHost(rawHost) {
  const host = String(rawHost || "").toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".home.arpa")) return true;
  const family = net.isIP(host);
  if (family === 4) return isPrivateV4(host);
  if (family === 6) return isPrivateV6(host);
  return false;
}

function isPrivateV4(host) {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b] = parts;
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51) ||
    (a === 203 && b === 0)
  );
}

function isPrivateV6(host) {
  const value = host.toLowerCase();
  if (value === "::" || value === "::1") return true;
  if (value.startsWith("fc") || value.startsWith("fd")) return true;       // unique local
  if (/^fe[89ab]/.test(value)) return true;                                // link local
  if (value.startsWith("ff")) return true;                                 // multicast
  if (value.startsWith("2001:db8")) return true;                            // documentation
  if (value.startsWith("::ffff:") || value.startsWith("64:ff9b::")) return true; // mapped/NAT64
  return false;
}

/** @template T @param {Promise<T>} task @param {number} ms @param {string} message @returns {Promise<T>} */
async function withTimeout(task, ms, message) {
  let timer;
  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
