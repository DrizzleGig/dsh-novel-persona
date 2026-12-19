// Deterministic sidebar simulation. Each keyed component gets its own hooks.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { setImmediate } from "node:timers/promises";

async function mount() {
  let factory, Panel, state, cursor;
  const window = { __ModuleLoader__: { load(m) { factory = m.factory; } } };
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
  return { nodes, click, input, visible, saved, switchTo, remote, button };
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
  const fields = () => nodes().filter(n => n.type === "textarea").map(n => n.props.value);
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
