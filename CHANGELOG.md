# CHANGELOG

## 0.2.2 — 2026-12-10 · 修复 issue #1：Remote 信封未解包

- 根因：DSH 0.2.2-rc.5 的 Client Remote 成功返回 `{ ok: true, value }`、失败返回 `{ ok: false, error }`（`@deepseek-ai/dsh-api-gateway` 的 `invoke()`）；`client.js` 的 `unwrap()` 只处理失败分支，成功时把整个信封当业务数据，导致 `status.project`、`tags`、`value.project.projectId` 全部取错。
- 修复：`unwrap()` 成功时返回 `value`，失败时抛出 `error.message`；同时兼容旧版直接返回值，并避免误拆业务对象自带的 `ok` 字段。
- 修复：没有项目时「+ 新建人物」改为可点击并提示先建项目，空态文案与按钮状态一致；标签兜底失败时显示真实原因。
- 修复：`manifest.json`、快照、设置页版本统一从 `package.json` 读取，不再硬编码 `0.2.0`。
- `package.json` 增加 `engines.dsh >=0.2.2-rc.5`，README 注明目标 DSH 契约与复验边界。
- 新增 3 项客户端信封回归测试 + 2 项版本来源测试；测试 82/82。真实 GUI 复验待维护者在 macOS/Windows 上完成。

## 0.2.1 — 2026-11-30 · README 发现性补丁

- README 增加「和其他小说工具的区别」段与选型页链接；首屏未改。
- locale 元数据清理；无运行时代码变更。

## 0.2.0 — 2026-11-29 · P0：OOC/关系/强度/项目标签/批量抓取

- OOC 检查 0.2：硬/强约束引文、说话禁忌、知识边界（含否定/双重否定保护）、互斥标签、enforcement；返回 blocker/warning 与建议，不改正文。客户端「约束」页新增写后检查卡。
- 关系图：人物卡 relations 编辑 + 人物页邻接图；简报 Markdown/JSON 带关系（称呼/态度/边界/未说破）。
- 标签强度 1–5：人物卡 `tagIntensity`，简报显示 `冷静(5)`。
- 项目级标签包：自定义标签可写 `projects/<id>/tags/custom.json`；全局旧标签兼容，本书标签不与全局同 id；删除带 scope，缺失标签不扫卡。
- 批量抓取队列：最多 20 页、顺序、1500–5000ms 间隔、逐页入库、needsLogin 停手、可取消；`persona_browser_capture_batch` / `persona_list_captures`。
- kit 快照导入：kit 0.7.4 读取 persona 快照，hash 校验、同 revision no-op、diff、导入 proposed、更新回 proposed。
- 测试 77/77；Codex P0 标签删除已复审闭合。

## 0.1.3

- 标签页重做：吸顶工具栏、维度胶囊导航（带数量）、搜索/清空、已选托盘、全选当前/本组。
- 304 个标签改为响应式网格卡片（420px 宽约 2 列，宽屏 3 列，窄屏 1 列）；卡片有 hover 抬升、选中描边、勾选块、自定义小标记。
- 每个维度有独立色标/字标/数量；标签详情面板从底部移到工具栏下方，点「⋯」自动滚动到详情；支持键盘 Enter/Space 勾选。
- 自定义标签表单改为工具栏开关 + 独立卡片，不再藏在长页面底部。
- 版本 0.1.3；只改 UI/交互，不改数据 schema；npm/GitHub 发布待作者验收。

## 0.1.2

- 新增“登录态浏览器抓取”桥：系统 Edge/Chrome + 独立持久化 profile + CDP；使用者自己登录，插件不保存密码。
- 新增 `persona_browser_login` / `persona_browser_status` / `persona_browser_capture` / `persona_browser_search` / `persona_browser_stop`；Remote 同步。
- 学习页新增“登录态浏览器抓取（爬虫）”卡片：登录窗口、抓取搜索页、抓取单页、查看/关闭会话。
- 抓取只做单页/单次搜索页，不自动翻页、不绕过验证码/付费墙；屏蔽本机/内网 URL；页面要求登录时返回 `needsLogin`。
- 标签页增加 304 个内置标签的本地兜底：宿主 Remote 返回空时仍能显示/勾选全部内置标签，并提示重载。
- 版本号 0.1.2；真实站点/真实登录实测后置。

## 0.1.1

- 标签页改为“全部 304 + 自定义标签”全部展开、逐项勾选；支持按维度全选、搜索、详情、编辑/删除自定义标签。
- 新增自定义标签 CRUD：`persona_save_tag` / `persona_delete_tag`；删除时同步从人物卡移除。
- 检索修复：不选标签也可以输入检索词；标签勾选后可直接检索。
- 浏览器辅助检索：必应/百度/起点/晋江/番茄/知乎一键打开；浏览器结果可回填为来源；支持读取单个公开网页。
- 约束三档改为中文：硬约束 / 强倾向 / 偏好；约束列表显示作用域、目标角色、启停与删除。
- 人物卡的标签选择改为全量搜索 + 复选框，不再只显示前 40 个。
- 顶栏增加底色快捷选择；设置/空态/冲突态文案优化。

## 0.1.0

- 首个可用版本：右栏「人设」五页（人物/标签/学习/约束/设置）。
- 9 类角色定位；人物卡 CRUD；`expectedRevision` 冲突保护。
- 304 个内置标签（11 维），每个带 summary/markers/craft/pitfalls。
- book/character/relationship/scene 四级约束；hard/strong/soft；L1–L5；确定性冲突检测。
- 文件/文件夹/路径/粘贴导入；TXT/MD/EPUB/DOCX；默认不落整本原文。
- 标签 → `ctx.web.search` 检索；浅学候选；证据子串校验 + 8-gram 反抄袭。
- `persona_brief` 写前简报；`persona_check` 基础检查；`persona_export_snapshot` kit 快照。
- 20 种底色 + 跟随宿主；导入/学习后台任务与取消。
- 只写 `.dsh-novel-persona/`；不写正文、不碰其他插件目录。
