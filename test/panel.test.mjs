// Deterministic sidebar simulation. Each keyed component gets its own hooks.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { setImmediate } from "node:timers/promises";

async function mount() {
  let factory, Panel, state, cursor;
  const window = { confirm: () => true, __ModuleLoader__: { load(m) { factory = m.factory; } } };
  const source = await readFile(new URL("../client.js", import.meta.url), "utf8");
  vm.runInNewContext(source, { window, console, setTimeout: () => 0 });
  const effects = [];
  const instances = [];
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
    useState(value) {
      const hooks = state;
      const i = cursor++;
      if (!(i in hooks)) hooks[i] = typeof value === "function" ? value() : value;
      return [hooks[i], v => { hooks[i] = typeof v === "function" ? v(hooks[i]) : v; }];
    },
    useRef(value) { return state[cursor++] ??= { current: value }; },
    useEffect(fn) {
      const i = cursor++;
      if (!(i in state)) { state[i] = true; effects.push(fn); }
    },
  };
  const projects = [{ projectId: "A", title: "甲书" }, { projectId: "B", title: "乙书" }];
  const saved = [];
  const host = {
    status: () => ({ projects, project: projects[0], settings: {} }),
    listCards: (_, o) => ({ cards: [{ personaId: "card" + o.projectId, name: "人物" + o.projectId }] }),
    listConstraints: () => ({ constraints: [] }),
    listCraft: () => ({ craft: Array.from({ length: 13 }, (_, i) => ({
      patternId: "id" + i, status: i === 12 ? "candidate" : "confirmed", when: "场景" + (i + 1), does: "回头",
      evidence: [{ quote: "可核对引文", url: "https://example.org/a" }],
    })) }),
    listTags: () => ({ tags: [{ id: "temperament.01", label: "冷静", dimension: "temperament" }] }),
    saveConstraint: (_, o) => { saved.push(o); return { constraint: o.constraint }; },
    brief: (_, o) => ({ markdown: "简报-" + o.projectId }),
    exportSnapshot: (_, o) => ({ snapshot: { personaRevision: 1, hash: "hash-" + o.projectId } }),
    discover: (_, o) => ({ search: { searchId: "search-" + o.projectId, sources: [{ title: "来源-" + o.projectId, url: "https://example.org/a" }] } }),
  };
  const remote = Object.fromEntries(Object.entries(host).map(([k, fn]) => [k, async (...args) => ({ ok: true, value: fn(...args) })]));
  const ctx = {
    remote: { $mount: async () => {} },
    get: name => name === "remote.personaPanel" ? remote : { register() {} },
    effect: fn => fn(), inject: (_, fn) => fn(ctx),
    slots: { inject: (_, fn) => fn(), register(def, component) { if (def.name === "sidebar.right.pane.tab") Panel = component; } },
  };
  await factory(() => React).apply(ctx);
  function walk(node) { return node?.type ? [node, ...node.children.flatMap(walk)] : []; }
  function nodes() {
    let node = { type: Panel, props: { sessionId: "sim", remote } };
    let depth = 0;
    while (typeof node.type === "function") {
      if (!instances[depth] || instances[depth].key !== node.props.key) {
        instances.length = depth;
        instances.push({ key: node.props.key, hooks: [] });
      }
      state = instances[depth++].hooks;
      cursor = 0;
      node = node.type(node.props);
    }
    for (const fn of effects.splice(0)) fn();
    return walk(node);
  }
  const button = label => nodes().find(n => n.type === "button" && n.children.includes(label));
  const click = async label => {
    const el = button(label);
    assert.ok(el && !el.props.disabled, label);
    await el.props.onClick();
  };
  const change = (el, value) => el.props.onChange({ target: { value } });
  const input = (p, v) => change(nodes().find(n => n.props.placeholder?.startsWith(p)), v);
  const visible = () => nodes().flatMap(n => n.children.filter(v => typeof v === "string")).join("|");
  const switchTo = async id => {
    change(nodes().find(n => n.type === "select"), id);
    nodes();
    await setImmediate();
  };
  nodes();
  await setImmediate();
  return { nodes, click, input, visible, saved, switchTo, remote, button, window };
}

test("panel defaults to book and does not carry drafts or search results across projects", async () => {
  const { nodes, click, input, visible, saved, switchTo } = await mount();
  await click("约束");
  input("一句话", "禁止提及「红灯」");
  await click("保存约束");
  assert.equal(saved[0].constraint.scope, "book");
  await click("生成简报");
  await click("导出快照");
  input("粘贴本章", "甲书正文");
  input("一句话", "甲书规则");
  await click("学习");
  input("检索词", "甲书检索");
  await click("宿主检索");
  assert.match(visible(), /来源-A/);
  await switchTo("B");
  assert.doesNotMatch(visible(), /来源-A|浅学这些来源/);
  await click("约束");
  assert.doesNotMatch(visible(), /简报-A|hash-A/);
  const fields = () => ["一句话", "粘贴本章"].map(prefix => nodes().find(n => n.type === "textarea" && n.props.placeholder.startsWith(prefix)).props.value);
  assert.deepEqual(fields(), ["", ""]);
  await switchTo("A");
  assert.deepEqual(fields(), ["甲书规则", "甲书正文"]);
});

test("late brief cannot overwrite another visit to the same project", async () => {
  const { click, switchTo, visible, remote } = await mount();
  await click("约束");
  let release;
  remote.brief = () => new Promise(resolve => { release = resolve; });
  const pending = click("生成简报");
  await switchTo("B");
  await switchTo("A");
  release({ ok: true, value: { markdown: "迟到简报" } });
  await pending;
  assert.doesNotMatch(visible(), /迟到简报/);
});

test("panel prioritizes pending candidates, paginates and retries failed refresh", async () => {
  const { click, button, visible, remote } = await mount();
  await click("学习");
  assert.match(visible(), /场景13/);
  assert.ok(button("确认"));
  await click("显示更多写法");
  assert.equal(button("显示更多写法"), undefined);
  const status = remote.status;
  remote.status = async () => ({ ok: false, error: { message: "测试断开" } });
  await click("刷新");
  assert.match(visible(), /测试断开/);
  remote.status = status;
  await click("重试");
  assert.ok(button("刷新"));
});

test("project and card drafts survive refresh, failed save and typing during a pending save", async () => {
  const { nodes, click, input, visible, remote, switchTo, button } = await mount();
  const cards = ["甲", "乙"].map(name => ({ personaId: name, projectId: "A", name, status: "confirmed", revision: 1 }));
  remote.listCards = async (_, args) => ({ cards: args.projectId === "A" ? cards : [] });
  await click("刷新");
  const open = id => {
    button("人物列表")?.props.onClick();
    nodes().find(node => node.type === "button" && node.props.key === id).props.onClick();
  };
  const read = label => nodes().find(n => n.props.placeholder?.startsWith(label))?.props.value;
  open("甲");
  input("表面温和", "初稿");
  input("“哥”", "兄长，");
  input("“哥”", read("“哥”") + "哥哥");
  open("乙");
  input("表面温和", "乙稿");
  await switchTo("B");
  assert.equal(read("表面温和"), undefined);
  await switchTo("A");
  assert.equal(read("表面温和"), "乙稿");
  open("甲");
  await click("刷新");
  assert.equal(read("表面温和"), "初稿");
  remote.saveCard = async () => ({ ok: false, error: { message: "保存失败" } });
  await click("保存人物卡");
  assert.match(visible(), /保存失败/);
  assert.equal(read("“哥”"), "兄长，哥哥");
  let release;
  const send = args => {
    assert.equal(args.expectedRevision, cards[0].revision);
    assert.equal(args.card._tabooText, undefined);
    assert.deepEqual([...args.card.speech.tabooWords], ["兄长", "哥哥"]);
    cards[0] = { ...args.card, revision: cards[0].revision + 1 };
    return { card: cards[0] };
  };
  remote.saveCard = (_, args) => new Promise(resolve => { release = () => resolve(send(args)); });
  const saving = click("保存人物卡");
  input("表面温和", "续写");
  release();
  await saving;
  assert.equal(read("表面温和"), "续写");
  assert.equal(cards[0].summary, "初稿");
  assert.match(visible(), /未保存/);
  remote.saveCard = async (_, args) => send(args);
  await click("保存人物卡");
  assert.equal(cards[0].revision, 3);
  assert.equal(cards[0].summary, "续写");
  open("乙");
  assert.equal(read("表面温和"), "乙稿");
});

test("in-panel project creation trims the title, respects IME composition and retries without a prompt", async () => {
  const { click, button, nodes, visible, remote } = await mount();
  await click("项目");
  const title = () => nodes().find(n => n.props["aria-label"] === "书名");
  assert.equal(button("创建项目").props.disabled, true);
  title().props.onChange({ target: { value: "  雾港  " } });
  const requests = [];
  remote.createProject = async (_, options) => {
    requests.push(options.title);
    return requests.length === 1 ? { ok: false, error: { message: "无法创建" } } : { project: { projectId: "B" } };
  };
  title().props.onKeyDown({ key: "Enter", nativeEvent: { isComposing: true } });
  assert.equal(requests.length, 0);
  await click("创建项目");
  assert.match(visible(), /无法创建/);
  assert.equal(title().props.value, "  雾港  ");
  await click("创建项目");
  nodes();
  await setImmediate();
  assert.deepEqual(requests, ["雾港", "雾港"]);
  assert.match(visible(), /人物B/);
});

test("empty conflicts give feedback and late rule saves do not clear subsequent typing", async () => {
  const { click, input, nodes, visible, remote } = await mount();
  await click("约束");
  remote.conflicts = async () => ({ conflicts: [] });
  await click("检查冲突");
  assert.match(visible(), /未发现规则或标签冲突/);
  input("一句话", "禁止提及「北岸」");
  let release;
  remote.saveConstraint = (_, options) => new Promise(resolve => {
    release = () => resolve({ constraint: { ...options.constraint, revision: 1 } });
  });
  const saving = click("保存约束");
  input("一句话", "禁止提及「南岸」");
  release();
  await saving;
  assert.equal(nodes().find(n => n.props.placeholder?.startsWith("一句话")).props.value, "禁止提及「南岸」");
});

test("people search filters cards and return preserves unsaved aliases and reveal chapter", async () => {
  const { click, input, nodes, visible } = await mount();
  nodes().find(n => n.props.key === "cardA").props.onClick();
  input("例如小遥", "阿遥，林掌柜");
  input("留空表示未定", "8");
  await click("人物列表");
  input("搜索姓名", "南岸");
  assert.match(visible(), /未找到人物/);
  input("搜索姓名", "林掌柜");
  nodes().find(n => n.props.key === "cardA").props.onClick();
  assert.equal(nodes().find(n => n.props.placeholder === "留空表示未定").props.value, "8");
});

test("late verdicts are discarded on a cast change, chapter and body edits clear current results", async () => {
  const { nodes, click, input, visible, remote } = await mount();
  await click("约束");
  input("粘贴本章", "白灯");
  input("第几章", "6");
  const clean = { stats: { blockers: 0 }, violations: [] };
  let release;
  remote.check = () => new Promise(resolve => { release = resolve; });
  const checking = click("检查 OOC");
  nodes().find(n => n.props.type === "checkbox").props.onChange({ target: { checked: true } });
  release(clean);
  await checking;
  assert.doesNotMatch(visible(), /无阻断项/);
  let checkArgs, briefArgs;
  remote.check = async (_, args) => { checkArgs = args; return clean; };
  remote.brief = async (_, args) => { briefArgs = args; return { markdown: "本章简报" }; };
  await click("检查 OOC");
  await click("生成简报");
  assert.equal(briefArgs.chapter, 6);
  assert.equal(checkArgs.chapter, briefArgs.chapter);
  assert.deepEqual([...checkArgs.cast], ["cardA"]);
  assert.deepEqual(checkArgs.cast, briefArgs.cast);
  assert.match(visible(), /无阻断项/);
  input("第几章", "7");
  assert.doesNotMatch(visible(), /无阻断项|本章简报/);
  await click("检查 OOC");
  input("粘贴本章", "红灯");
  assert.doesNotMatch(visible(), /无阻断项/);
});

test("snapshot cancellation writes nothing, confirmation sends the exact preview identifier", async () => {
  const { click, visible, remote, window } = await mount();
  await click("约束");
  remote.previewSnapshot = async () => ({ snapshotId: "s_1", warnings: ["章界可能丢失"], cards: 2, constraints: 1, craft: 0 });
  let count = 0;
  remote.exportSnapshot = async (_, args) => {
    assert.equal(args.expectedSnapshotId, "s_1");
    count++;
    return { snapshot: { hash: "verified", personaRevision: 2 } };
  };
  window.confirm = message => { assert.match(message, /章界可能丢失/); return false; };
  await click("导出快照");
  assert.equal(count, 0);
  window.confirm = () => true;
  await click("导出快照");
  assert.equal(count, 1);
  assert.match(visible(), /verified/);
  await click("刷新");
  assert.doesNotMatch(visible(), /verified/);
});

test("chapter shortcut keeps the same draft and discards late candidates after a chapter change", async () => {
  const { click, input, remote, visible, nodes } = await mount();
  await click("章末变化");
  input("第几章", "3");
  input("粘贴本章", "甲得知真相。");
  let release;
  remote.extractChanges = (_, args) => {
    assert.equal(args.chapter, 3);
    return new Promise(resolve => { release = resolve; });
  };
  const pending = click("本地提取");
  input("第几章", "4");
  release({ items: [{ status: "pending", name: "迟到的人物", evidence: "迟到的候选" }] });
  await pending;
  assert.doesNotMatch(visible(), /迟到的人物|迟到的候选|采纳到卡/);
  await click("逐条复核");
  assert.equal(nodes().find(n => n.props.placeholder?.startsWith("粘贴本章")).props.value, "甲得知真相。");
});
