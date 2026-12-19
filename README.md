# dsh-novel-persona

<p>
  <a href="https://www.npmjs.com/package/dsh-novel-persona"><img alt="npm" src="https://img.shields.io/npm/v/dsh-novel-persona?style=flat-square&label=npm&color=cb3837"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square"></a>
  <a href="https://github.com/DrizzleGig/dsh-novel-persona/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/DrizzleGig/dsh-novel-persona?style=social"></a>
</p>

DSH 小说插件·人设：**人设圣经 + 全书最高约束 + 人设驱动写法库**。

右栏五页：人物 / 标签 / 学习 / 约束 / 设置。可建人物卡、设主角/配角/反派等 9 类定位、浏览 **304 个内置标签 + 自定义标签并逐项勾选**、导入小说文件或文件夹、按标签或自由词检索同类主角小说、**打开浏览器搜索/回填结果/读取单页**、浅学“人设→写法”候选、生成写作简报、导出给 kit 的一次性快照。约束三档在 UI 中显示为**硬约束 / 强倾向 / 偏好**。

> 只写 `.dsh-novel-persona/`；不写正文、不碰其他插件目录；默认不落整本原文，只存元数据/章节索引/短证据。

## 0.2.4（2026-12-20）

[草稿保护、章节检查与后台任务修复](https://github.com/DrizzleGig/dsh-novel-persona/blob/v0.2.4/CHANGELOG.md) · [使用与升级说明](https://github.com/DrizzleGig/dsh-novel-persona/blob/v0.2.4/docs/DETAIL.md)

## 0.2.3（2026-12-20）

[约束、项目隔离与快照修复及升级提示](https://github.com/DrizzleGig/dsh-novel-persona/blob/v0.2.3/CHANGELOG.md)

## 0.2.2（2026-12-10）

> 修复 [#1](https://github.com/DrizzleGig/dsh-novel-persona/issues/1)：人设面板没有解包 DSH Client Remote 的 `{ ok, value }` 信封，导致新建人物无反应、标签页误报「宿主标签服务返回为空」。

- 客户端 `unwrap` 同时支持 DSH 0.2.2-rc.5 的 `{ ok: true, value }` / `{ ok: false, error }` 信封和旧版直接返回值；失败时显示真实 `error.message`。
- 右栏所有 Remote 调用共用同一个 `unwrap`，新建项目、新建人物、标签、人物列表、简报、快照等恢复按业务值处理。
- 没有项目时「+ 新建人物」不再静默禁用：按钮可点击并提示先建项目，空态文案与按钮状态一致。
- `manifest.json`、快照与设置页版本改从 `package.json` 读取，不再硬编码 `0.2.0`。
- `package.json` 声明 `engines.dsh >=0.2.2-rc.5`，README 注明目标 DSH 契约与复验边界。

## 0.2.1（2026-11-30）

> README 发现性补丁：增加「和其他小说工具的区别」段与选型页链接；功能与 0.2.0 相同。

## 0.2.0

- **OOC 检查 0.2**：写后检查硬/强约束引文、说话禁忌、知识边界（含“不知道”否定保护）、互斥标签；只提示不改正文。
- **关系图**：人物卡 `relations` 编辑 + 人物页邻接图；简报带关系。
- **标签强度 1–5**：人物卡标签可设强度，简报显示 `冷静(5)`。
- **项目级标签包**：自定义标签可写进本书 `projects/<id>/tags/custom.json`；全局旧标签仍兼容。
- **批量抓取队列**：最多 20 页、顺序、每页间隔 2 秒、抓完立即入库、可取消；真实站点实测后置。
- **kit 快照导入**：kit **0.7.4+** 读取 persona 快照，hash 校验、同 revision 幂等、diff 后导入为待确认；persona 只导出快照，不写 kit 数据。

## 0.1.3 标签页重做

- 吸顶工具栏：搜索、维度胶囊导航（11 维 + 数量）、已选托盘。
- 304 个标签改成响应式网格卡片：420px 侧栏约 2 列，宽屏自动到 3 列；带 hover 抬升、选中描边、勾选块；支持键盘 Enter/Space。
- 每个维度独立色标/字标/数量；标签详情点「⋯」自动滚动到面板；自定义标签入口移到工具栏。
- 0.1.3 只改 UI/交互，数据 schema 不变。

## 0.1.1 重点

- 标签页：11 维分组、**全部标签展开**、逐项 checkbox；全选本组/当前列表；搜索；自定义标签新建/编辑/删除。
- 检索：不选标签也可输入检索词；标签勾选后检索；一键打开必应/百度/起点/晋江/番茄/知乎；浏览器结果回填；读取单个公开网页。
- 约束：`hard/strong/soft` 在 UI 显示为 **硬约束 / 强倾向 / 偏好**；列表显示目标角色、启停、删除。
- 人物卡标签：全量搜索 + checkbox，不再只显示前 40 个。
- 顶栏可直接切换底色。

## 0.1.2 新增：登录态浏览器抓取

- 系统 Edge/Chrome + 独立持久化配置目录（`.dsh-novel-persona/browser/profile/`）。
- 使用者点「登录窗口」自己登录；插件不保存账号/密码，只复用浏览器 cookie。
- 「抓取搜索页」支持必应/百度/起点/晋江/番茄/知乎；「抓取此页」抓单个作品/章节/书评页。
- 只做单页/单次搜索页，不自动翻页、不绕过验证码/付费墙；页面要求登录时返回 `needsLogin`。
- 抓取结果自动填入“浏览器结果回填”，再生成可浅学来源。
- 真实站点/登录实测按作者要求后置。

## 安装

```bash
npm i dsh-novel-persona
```

装好后在 DSH 右栏打开「人设」；首次打开会提示新建项目。

- **目标 DSH 契约**：`0.2.2-rc.5`。该版本的 Client Remote 成功返回 `{ ok: true, value }`、失败返回 `{ ok: false, error }`（已核对 `@deepseek-ai/dsh-api-gateway@0.2.2-rc.5` 源码）；插件按此契约解包，同时兼容旧版直接返回值。
- `package.json` 声明 `"engines": { "dsh": ">=0.2.2-rc.5" }`；更低版本未验证，DSH 安装/启动时会按该范围检查。
- 0.2.4 在 Windows 上通过 125 项自动化测试（Node 20.19.5 和 24.22.1），并完成面板模拟和本地 kit 快照导入验证。真实 DSH 宿主、登录态网站、模型和 macOS arm64 GUI 尚未复验。

## 数据边界

```
.dsh-novel-persona/
  manifest.json / settings.json
  projects/<projectId>/project.json
  projects/<projectId>/cards/<cardId>.json
  projects/<projectId>/constraints/<constraintId>.json
  projects/<projectId>/relations/<relationId>.json
  projects/<projectId>/craft/<patternId>.json
  projects/<projectId>/evidence/<evidenceId>.json
  projects/<projectId>/snapshots/<snapshotId>.json
  projects/<projectId>/captures/<captureId>.json
  projects/<projectId>/tags/custom.json
  library/works/<workId>/work.json
  search/<searchId>.json
  jobs/<jobId>.json
  jobs/results/<jobId>.json
  tags/custom.json
  tag-packs/*.json
  browser/profile/              # 登录态浏览器配置（cookie；不打包/不备份）
  browser/session.json          # 端口/owner PID/代理端口（不含密码）
```

- 默认 `storeSourceSnapshot=false`：导入只留来源哈希、章节索引、短证据；要反复深学再在设置里打开“保留原文快照”。
- 0.1.1 的联网检索走宿主 `ctx.web.search`；0.1.2 的登录态浏览器只抓**单页/单次搜索页**，不自动翻页、不绕过验证码/付费墙；抓取统一走本地受控代理，拒绝本机/内网地址。
- 学习候选必须作者确认，才进 `persona_brief` 与快照。

## 工具

`persona_status / persona_list_projects / persona_create_project / persona_list_cards / persona_save_card / persona_save_constraint / persona_brief / persona_check / persona_import / persona_scan_folder / persona_start_folder_import / persona_discover / persona_add_manual_search / persona_fetch_url / persona_learn / persona_job_status / persona_cancel_job / persona_export_snapshot / persona_list_craft / persona_confirm_craft / persona_save_tag / persona_delete_tag / persona_browser_login / persona_browser_status / persona_browser_capture / persona_browser_search / persona_browser_capture_batch / persona_list_captures / persona_browser_stop`

## 开发

```bash
npm test
npm run check
```

- 方案：`docs/方案-persona-人设与最高约束-2026-11-29.md`
- 0.1.2 浏览器抓取：`docs/persona-0.1.2-浏览器抓取与登录态-设计-2026-11-29.md`
- 0.2 路线：`docs/persona-0.2-优化与拓展-2026-11-29.md`
- 标签包：`data/tags/zh-core.json`（304 条，11 维）
- 不 import 其他小说包；导入解析器改编自 `dsh-novel-character`（MIT，同工作区）。

## 和其他小说工具的区别

- persona 管人设圣经、全书最高约束和人设驱动写法；character 管角色卡与角色对话。
- “全书最高约束”是提示词优先级，不保证模型绝对不漂移；persona 可单独用，也可供 kit 取快照。
- **选型页**：<https://drizzlegig.github.io/dsh-novel-kit/>

## 共同作者

0.1.3 共同作者：[@MiyueWinter](https://github.com/MiyueWinter) —— 文案、测试、设计与开发。

## 喜欢它？

如果「人设」帮你看住了角色，欢迎在 [GitHub](https://github.com/DrizzleGig/dsh-novel-persona) 点亮 ⭐，也欢迎 [Issue](https://github.com/DrizzleGig/dsh-novel-persona/issues) 或 [PR](https://github.com/DrizzleGig/dsh-novel-persona/pulls)。

## 许可证

MIT License，见 [LICENSE](LICENSE)。
