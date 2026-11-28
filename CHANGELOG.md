# CHANGELOG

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
