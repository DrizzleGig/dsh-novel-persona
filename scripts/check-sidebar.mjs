// Offline browser regression. Node 24 + externally supplied React, ReactDOM, esbuild,
// playwright-core and installed Edge. No credentials, model, or daily DSH profile.
import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const deps = buildSync({
  stdin: { contents: 'window.React=require("react");window.ReactDOM=require("react-dom/client")', resolveDir: process.cwd() },
  nodePaths: require.resolve.paths('react'), bundle: true, write: false, define: { "process.env.NODE_ENV": '"production"' },
}).outputFiles[0].text;

const hooks = registerHooks({
  resolve(name, context, next) {
    const source = {
      "@deepseek-ai/dsh-session": "export const SessionId=id=>id",
      "@deepseek-ai/dsh-typert-protocol": "export const Remote=()=>()=>{};export class TypertRemoteService{constructor(ctx){this.ctx=ctx}}",
    }[name];
    return source ? { url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true } : next(name, context);
  },
});
const { default: Remote } = await import("../lib/remote.js");
hooks.deregister();
const output = process.argv[2] ? resolve(process.argv[2]) : null;
if (output) await mkdir(output, { recursive: true });
const root = await mkdtemp(join(tmpdir(), "persona-edge-"));
const api = new Remote({
  agents: { get: id => ({ id, model: { current: () => ({ provider: "mock", model: "offline" }) } }) }, typert: { register() {} },
  llm: { async *stream(input) {
    const { cast } = JSON.parse(input.messages[1].content[0].text);
    const actor = cast.find(c => c.name === "林遥");
    yield { type: "text-delta", text: JSON.stringify({ changes: [
      { kind: "attitude", personaId: actor.personaId, targetName: "沈砚", after: "信任", evidence: "林遥开始信任沈砚。" },
      { kind: "knowledge", personaId: actor.personaId, after: "假证据", evidence: "林遥知道假证据。" }
    ] }) };
  } },
  workingDirectory: { ensure: async () => root },
});
const errors = [];
const session = "sidebar-test";
let browser;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-gpu"] });
  const page = await browser.newPage({ viewport: { width: 360, height: 720 }, locale: "zh-CN", offline: true });
  console.log("Edge", browser.version());
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => errors.push(error.message));
  let acceptNext = "";
  page.on("dialog", async dialog => {
    if (acceptNext && dialog.message().includes(acceptNext)) {
      acceptNext = "";
      await dialog.accept();
    } else await dialog.dismiss();
  });
  const calls = [];
  let fail = "";
  await page.exposeFunction("invokePersona", async (method, id, options) => {
    try {
      assert.equal(id, session);
      if (/^(browser|discover|learn|fetchUrl)/.test(method)) throw Error("offline");
      calls.push(method);
      if (fail === method) throw Error("测试中断");
      return { ok: true, value: await api[method](id, options) };
    } catch (error) { return { ok: false, error: { message: error.message } }; }
  });
  await page.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px "Microsoft YaHei",sans-serif;color:var(--dsw-alias-label-primary,#202f43);background:var(--dsw-alias-bg-base,#fff)}header{height:42px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;border-bottom:1px solid #ddd}main{height:calc(100vh - 43px)}</style><header><span>模拟会话</span><div id="launch"></div></header><main></main>');
  await page.addScriptTag({ content: deps });
  await page.evaluate(() => {
    window.__ModuleLoader__ = { load(spec) { window.plugin = spec.factory(() => React); } };
    window.prompt = () => { throw Error("prompt() is and will not be supported."); };
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied = text; } } });
  });
  await page.addScriptTag({ content: await readFile(process.argv[3] || new URL("../client.js", import.meta.url), "utf8") });
  await page.evaluate(async sessionId => {
    const slots = {};
    let tab;
    const mount = (name, root) => {
      const { def, component } = slots[name];
      root.render(React.createElement(component, def.inject(sessionId)));
    };
    const panel = ReactDOM.createRoot(document.querySelector("main"));
    const services = {
      "remote.personaPanel": new Proxy({}, { get: (_, key) => (id, options) => window.invokePersona(key, id, options) }),
      sidebarRightTabs: { register(spec) { tab = spec; } },
      sidebarRight: { openTab(kind) {
        if (window.failOpen) throw Error("无法打开测试页");
        if (kind !== tab.kind || !tab.keepMounted || tab.id !== slots["sidebar.right.pane.tab"].def.key) throw Error("sidebar contract");
        mount("sidebar.right.pane.tab", panel);
      } },
    };
    const ctx = {
      get: key => services[key], effect: fn => fn(), inject: (_, fn) => fn(ctx),
      remote: { $mount: async () => {} },
      slots: { inject: (_, fn) => fn(), register: (def, component) => { slots[def.name] = { def, component }; } },
    };
    await window.plugin.apply(ctx);
    mount("conversation.session.header.utilities", ReactDOM.createRoot(document.querySelector("#launch")));
  }, session);
  const button = name => page.getByRole("button", { name, exact: true });
  const click = name => button(name).click();
  const shot = async name => { if (output) await page.screenshot({ path: join(output, name + ".png") }); };
  const field = name => page.getByPlaceholder(name);
  const inView = locator => locator.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return el.contains(hit);
  });
  const launch = page.locator("#launch button");
  await page.evaluate(() => { window.failOpen = true; });
  await page.bringToFront();
  await launch.click({ timeout: 30000 });
  await button("重试打开人设面板").waitFor();
  await page.evaluate(() => { window.failOpen = false; });
  await launch.press("Enter");
  await button("创建项目").waitFor();
  assert.equal(await button("创建项目").isEnabled(), false);
  await shot("01-start");
  const title = page.getByLabel("书名", { exact: true });
  await title.fill(" 雾港来信 ");
  fail = "createProject";
  await click("创建项目");
  await page.getByRole("alert").waitFor();
  assert.equal(await title.inputValue(), " 雾港来信 ");
  fail = "";
  await title.press("Enter");
  await button("新建人物").waitFor();
  const { projects: [project] } = await api.listProjects(session);
  assert.equal(project.title, "雾港来信");
  console.log("Launcher, project creation, failure + retry passed");

  const { projectId } = project;
  const name = page.getByLabel("姓名", { exact: true });
  await click("新建人物");
  await name.fill("林遥");
  await field("例如小遥").fill("小遥，林掌柜");
  await field("表面温和").fill("话很少，总把最好的船票留给别人。");
  await field("自己的身世").fill("密信下落");
  await field("留空表示未定").fill("8");
  await field("短句").fill("短句，不解释");
  await field("“哥”").fill("少爷");
  await click("人物列表");
  await page.locator(".np-person").first().click();
  assert.equal(await name.inputValue(), "林遥");
  await launch.click();
  assert.equal(await name.inputValue(), "林遥");
  await page.getByText("选择人物标签", { exact: false }).click();
  await field("搜索全部").fill("冷静");
  await page.getByRole("checkbox", { name: "冷静", exact: true }).check();
  await page.getByText("选择人物标签", { exact: false }).click();
  await click("添加关系");
  await field("对方名字").fill("沈砚");
  await field("称呼").fill("先生");
  fail = "saveCard";
  await click("保存人物卡");
  await page.getByRole("alert").waitFor();
  assert.equal(await field("自己的身世").inputValue(), "密信下落");
  fail = "";
  await name.press("Control+s");
  await page.getByText("人物卡已保存", { exact: true }).waitFor();
  const { cards: [saved] } = await api.listCards(session, { projectId });
  assert.equal(saved.knowledge.revealAtChapter, 8);
  assert.deepEqual(saved.aliases, ["小遥", "林掌柜"]);
  assert.equal(saved.tags.length, 1);
  assert.equal(saved.relations[0].address, "先生");
  await click("刷新");
  await name.waitFor();
  assert.equal(await field("留空表示未定").inputValue(), "8");
  await shot("02-card");
  console.log("Card draft, failure, Ctrl+S, reload and readback passed");
  const sample = [
    ["沈砚", "ally", "经营码头旧书铺，替人保管未寄出的信。"],
    ["季寒舟", "antagonist", "从不在白天见客。"],
    ["陆阿婆", "mentor", "认得港口每一条船。"],
    ["阿岚", "supporting", "爱打听消息，最怕欠人情。"],
    ["闻笙", "supporting", "从北岸寄来第一封匿名信。"],
    ["顾槐"], ["乔遇"], ["南瑾"], ["陈远"], ["何川"], ["方星"],
  ];
  for (const [name, role = "supporting", summary] of sample) {
    await api.saveCard(session, { projectId, card: { name, role, summary, status: "confirmed" } });
  }
  await click("刷新");
  await click("人物列表");
  assert.equal(await page.locator(".np-person").count(), 12);
  await shot("03-people");
  await page.locator(".np-person").first().click();
  assert.ok(await inView(name));
  await click("人物列表");
  await field("搜索姓名").fill("林掌柜");
  assert.equal(await page.locator(".np-person").count(), 1);
  await page.locator(".np-person").click();
  assert.equal(await name.inputValue(), "林遥");
  console.log("12-card navigation and alias search passed");

  await click("标签");
  const tags = page.locator(".dsh-persona-tag-card");
  assert.equal(await tags.count(), 304);
  const calm = page.getByRole("checkbox", { name: "冷静", exact: true });
  await calm.press("Space");
  assert.equal(await calm.getAttribute("aria-checked"), "true");
  await shot("04-tags");
  const last = page.locator(".dsh-persona-tag-detail").last();
  await last.scrollIntoViewIfNeeded();
  assert.ok(await inView(button("人物")));
  const toolbar = await page.locator(".np-tag-bar").boundingBox();
  assert.ok(toolbar.height < 145);
  console.log("Pinned filter height", toolbar.height);
  await last.click();
  await page.locator("[data-tag-detail]").waitFor();
  assert.ok(await inView(button("关闭")));
  assert.equal(await calm.getAttribute("aria-checked"), "true");
  await click("关闭");
  await page.waitForFunction(() => document.activeElement?.classList.contains("dsh-persona-tag-detail"));
  assert.ok(await inView(last));
  await page.getByLabel("搜索标签").fill("冷静");
  await click("查看详情 · 冷静");
  await button("从人物移除 · 林遥").waitFor();
  await click("关闭");
  await page.getByLabel("搜索标签").fill("热血");
  await click("查看详情 · 热血");
  await click("加入人物 · 林遥");
  await click("回人物卡保存");
  await name.waitFor();
  await click("保存人物卡");
  await page.getByText("人物卡已保存", { exact: true }).waitFor().catch(async error => {
    await shot("failure-card");
    console.error("After save", calls.slice(-6), await page.getByRole("alert").allInnerTexts());
    throw error;
  });
  assert.equal((await api.getCard(session, { projectId, personaId: saved.personaId })).card.tags.length, 2);
  console.log("Tag keyboard selection, detail, return and save passed");

  await click("人物列表");
  await click("本章简报");
  await button("生成简报").waitFor();
  await click("检查冲突");
  await page.locator("[data-conflicts]").waitFor();
  await field("一句话，可执行").fill("禁止说「北岸暗号」。");
  await click("保存约束");
  await page.getByText("约束已保存", { exact: true }).waitFor();
  await field("第几章").fill("7");
  await click("生成简报");
  await page.locator("[data-brief]:focus").waitFor();
  await shot("07-brief");
  await click("复制简报");
  await page.getByText("简报已复制").waitFor();
  assert.match(await page.evaluate(() => window.copied), /不知道：密信下落/);
  await field("第几章").fill("8");
  assert.equal(await page.locator("[data-brief]").count(), 0);
  await click("生成简报");
  await page.getByText(/已到揭示章/).first().waitFor();
  await field("第几章").fill("7");
  await click("编辑");
  await page.locator("[data-rule]:focus").waitFor();
  await field("一句话，可执行").fill("禁止说「渡口暗号」。");
  await click("更新约束");
  await page.getByText("约束已保存", { exact: true }).waitFor();
  await click("停用");
  await button("启用").waitFor();
  await click("启用");
  await button("停用").waitFor();
  const content = "夜里起了雾。小遥知道密信下落。";
  const manuscript = field("粘贴本章");
  await manuscript.fill(content);
  await click("检查 OOC");
  const locate = button("定位原句");
  await locate.waitFor();
  assert.match(await page.locator("[data-verdict]").innerText(), /1 条阻断/);
  await locate.click();
  assert.equal(await manuscript.evaluate(e => e.value.slice(e.selectionStart, e.selectionEnd)), "密信下落");
  assert.equal(await manuscript.inputValue(), content);
  await shot("05-check");
  await click("导出快照");
  await page.waitForFunction(() => !document.querySelector('button[title="刷新项目数据"]').disabled);
  assert.ok(!calls.includes("exportSnapshot"));
  console.log("Conflict, rule, brief, copy, chapter boundary, attribution, selection, snapshot cancel passed");

  const ready = () => page.locator('button[title="刷新项目数据"]:enabled').waitFor();
  const readCard = async () => (await api.getCard(session, { projectId, personaId: saved.personaId })).card;
  const widths = async () => {
    for (const width of [280, 320, 360, 420, 640]) {
      await page.setViewportSize({ width, height: 720 });
      assert.equal(await page.locator(".np-body").evaluate(e => e.scrollWidth - e.clientWidth), 0, "chapter overflow at " + width);
    }
    await page.setViewportSize({ width: 360, height: 720 });
  };
  await click("人物");
  await page.locator(".np-person").filter({ hasText: "林遥" }).click();
  await click("密信下落");
  assert.equal(await page.getByLabel("事项 1", { exact: true }).inputValue(), "密信下落");
  await page.getByLabel("读者知情").fill("8");
  await page.getByLabel("计划揭示").fill("15");
  await page.getByLabel("人物知情").fill("20");
  await page.getByLabel("知情证据 1").fill("林遥拆开密信。");
  await click("添加事项");
  await page.getByLabel("事项 2", { exact: true }).fill("渡船去向");
  await page.getByLabel("读者知情").last().fill("3");
  await page.getByLabel("计划揭示").last().fill("20");
  await widths();
  await page.locator("[data-timeline]").evaluate(e => e.scrollIntoView({ block: "center" }));
  await shot("08-timeline");
  await click("保存人物卡");
  await page.getByText("人物卡已保存", { exact: true }).waitFor();
  await click("刷新");
  await ready();
  assert.equal(await page.getByLabel("人物知情").first().inputValue(), "20");
  assert.equal((await readCard()).knowledge.timeline.length, 2);
  await click("人物列表");
  await click("本章简报");
  await field("第几章").fill("19");
  await click("生成简报");
  await page.locator("[data-brief]").getByText(/读者已知/).waitFor();
  await manuscript.fill("林遥说：“少爷。”沈砚说：“少爷。”");
  await click("检查 OOC");
  await button("误报").waitFor();
  const voice = page.getByLabel("说话人或视角");
  assert.equal(await voice.inputValue(), saved.personaId);
  await voice.selectOption({ label: "沈砚" });
  await click("误报");
  await page.getByText(/1 条提醒 · 1 待复核/).waitFor();
  await click("定位原句");
  assert.equal(await manuscript.evaluate(e => e.selectionStart === e.value.lastIndexOf("少爷")), true);
  await widths();
  await page.locator("[data-chapter]").evaluate(e => e.scrollIntoView({ block: "start" }));
  await shot("09-review");
  await click("本章例外");
  await page.getByText(/0 条提醒 · 0 待复核/).waitFor();
  await click("刷新");
  await ready();
  await click("检查 OOC");
  await button("撤销复核").waitFor();
  assert.equal(await voice.evaluate(el => el.selectedOptions[0].label), "沈砚");
  await click("撤销复核");
  await button("需修改").waitFor();
  await click("需修改");
  await page.getByText(/1 条提醒 · 0 待复核/).waitFor();
  await field("第几章").fill("20");
  assert.equal(await page.locator("[data-verdict]").count(), 0);
  await click("检查 OOC");
  await page.getByText(/2 条提醒 · 2 待复核/).waitFor();
  console.log("Timeline, reverse chapter check, repeated-hit selection, review, restore and undo passed");

  const chapter = "林遥终于得知了渡船去向。林遥开始信任沈砚。林遥改口叫沈砚“师父”。";
  await manuscript.fill(chapter);
  await click("章末变化");
  assert.equal(await manuscript.inputValue(), chapter);
  await click("AI 提取");
  await ready();
  assert.ok(!calls.includes("extractChanges"));
  acceptNext = "mock / offline";
  await click("AI 提取");
  await page.getByText(/跳过 1 项/).waitFor();
  await page.getByText("1 待确认", { exact: true }).waitFor();
  await click("本地提取");
  await page.getByText("3 待确认", { exact: true }).waitFor();
  await click("定位原句");
  assert.equal(await manuscript.evaluate(e => e.value.slice(e.selectionStart, e.selectionEnd)), "林遥终于得知了渡船去向。");
  await click("忽略");
  await page.getByText("2 待确认", { exact: true }).waitFor();
  await click("上一条");
  await click("恢复此条");
  await page.getByText("3 待确认", { exact: true }).waitFor();
  await click("采纳到卡");
  await ready();
  assert.equal((await readCard()).chapterLog, undefined);
  await click("刷新");
  await ready();
  await click("恢复候选");
  await page.getByText("3 待确认", { exact: true }).waitFor();
  await widths();
  await page.locator("[data-chapter]").evaluate(e => e.scrollIntoView({ block: "start" }));
  await shot("10-changes");
  for (let i = 2; i >= 0; i--) {
    acceptNext = "写入「林遥」";
    await click("采纳到卡");
    await page.getByText(i + " 待确认", { exact: true }).waitFor();
  }
  const adopted = await readCard();
  assert.equal(adopted.chapterLog.length, 3);
  assert.equal(adopted.relations[0].address, "师父");
  assert.equal(adopted.knowledge.timeline.find(row => row.term === "渡船去向").knownChapter, 20);
  assert.equal(await manuscript.inputValue(), chapter);
  await click("生成简报");
  await page.locator("[data-brief]").getByText(/师父/).waitFor();
  await field("第几章").fill("19");
  assert.equal(await page.locator("[data-changes]").count(), 0);
  await click("生成简报");
  await page.locator("[data-brief]").getByText(/先生/).waitFor();
  assert.doesNotMatch(await page.locator("[data-brief]").innerText(), /师父/);
  await click("人物");
  await page.locator(".np-person").filter({ hasText: "林遥" }).click();
  await page.getByText("章末采纳记录 · 3").click();
  await page.getByText("先生 → 师父", { exact: true }).waitFor();
  await click("人物列表");
  console.log("Mock AI consent, quote checks, ignore/restore, cancel, 3 adoptions and chapter history passed");

  await click("学习");
  await field("粘贴正文").fill("第一章 夜航\n灯塔在雨里亮了。");
  await field("可空").first().fill("孤岛手记");
  await click("粘贴导入");
  await page.getByText(/孤岛手记（/).first().waitFor();
  await click("检索");
  await field("冷静型主角").fill("渡口 | https://example.org/story | 林遥选择了夜渡。");
  await click("回填来源");
  await page.locator("[data-sources]").waitFor();
  await click("抓取");
  await button("登录窗口").waitFor();
  await click("写法");
  await page.getByText(/还没有候选写法/).waitFor();
  console.log("Local import, manual search and learning navigation passed");
  await click("人物");
  await page.locator(".np-person").filter({ hasText: "林遥" }).click();
  await field("表面温和").fill("切换项目时保留的草稿");
  await click("项目");
  await title.fill("白昼档案");
  await click("创建项目");
  await page.getByText("这本书还没有人物").waitFor();
  await page.getByLabel("当前项目").selectOption(projectId);
  await name.waitFor();
  assert.equal(await field("表面温和").inputValue(), "切换项目时保留的草稿");
  await click("删除");
  assert.equal(await name.inputValue(), "林遥");
  assert.ok(!calls.includes("deleteCard"));
  await click("设置");
  await click("底色：薄荷");
  await click("底色：跟随宿主");
  await click("标签");
  await click("自定义");
  await field("标签名").fill("怕雾又爱看海");
  await click("保存本书标签");
  await page.getByText(/怕雾又爱看海 ·/).first().waitFor();
  await click("关闭");
  await page.getByLabel("搜索标签").fill("");
  assert.equal(await tags.count(), 305);
  fail = "listTags";
  await click("刷新");
  await button("重新加载标签").waitFor();
  assert.equal(await tags.count(), 304);
  fail = "";
  await click("重新加载标签");
  await button("重新加载标签").waitFor({ state: "hidden" });
  assert.equal(await tags.count(), 305);
  console.log("Project isolation, deletion cancel, theme passed");
  for (const width of [280, 320, 360, 420, 640]) {
    await page.setViewportSize({ width, height: 620 });
    for (const tab of ["人物", "标签", "学习", "约束", "设置"]) {
      await click(tab);
      const overflow = await page.locator(".np-body").evaluate(e => e.scrollWidth - e.clientWidth);
      assert.equal(overflow, 0, tab + " overflow at " + width);
      assert.ok(await inView(button("设置")));
    }
  }
  console.log("Five widths × five sections passed");
  await page.setViewportSize({ width: 360, height: 720 });
  await page.evaluate(() => {
    const dark = { "label-primary":"#eef1f6","label-secondary":"#c1cad8","bg-base":"#16181f","bg-layer-1":"#20242d",
      "bg-layer-2":"#2b303b","brand-primary":"#96bfff","label-on-color":"#132035","border-l1":"#39424e","border-l2":"#536170" };
    for (const [key,value] of Object.entries(dark)) document.documentElement.style.setProperty("--dsw-alias-" + key, value);
  });
  await click("人物");
  await click("人物列表");
  await shot("06-dark");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
}
