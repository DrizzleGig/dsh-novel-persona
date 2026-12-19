# dsh-novel-persona

> 右栏「人设」：人设圣经 + 最高约束 + 人设驱动写法库。
> 只写 `.dsh-novel-persona/`；不写正文、不碰其他插件目录；默认不落整本原文。

## 它解决什么

- 人物设定写着写着就漂：这里把“性格”拆成可执行的行为/说话/压力反应/禁区。
- 角色卡只有形容词：每个标签都带行为标记、写法提示、易崩点。
- 想学同类主角只能自己拆书：按标签检索 → 浅学“人设→写法”候选 → 作者确认。
- 文风包管整本书不管“这个人”：persona 管角色驱动的局部写法，voice 管全书叙述基线。

## 五个子页

| 页 | 做什么 |
|---|---|
| 人物 | 新建/编辑人物卡；9 类定位；标签、说话、行为、知识边界、证据 |
| 标签 | 304 个内置标签（11 维）；搜索/详情/多选；用标签找小说 |
| 学习 | 文件/文件夹/路径/粘贴导入；标签检索；浅学候选；确认/拒绝 |
| 约束 | book/character/relationship/scene 四级；hard/strong/soft；冲突；简报；快照 |
| 设置 | 20 种底色；隐私开关；数据目录；版本 |

## 数据与隐私

- 插件在工作区的 `.dsh-novel-persona/` 下保存数据。人物、约束、写法、抓取和快照分项目存放。`search/` 与 `jobs/` 在插件数据根，按记录里的项目 ID 区分。`library/works/` 按作品 ID 存放。
- 作品导入默认只存元数据、章节索引和短证据。启用“保留原文快照”后，新作品才保存解析后的正文。再次导入时会提示是否复用，补存需要单独同意。旧项目稿没有可靠归属时只提示数量，不改写原记录。
- 检索可通过宿主、浏览器和手动回填进行。打开网页、抓取链接或浅学前先核对允许使用的材料。关闭联网检索不等于禁用所有网页操作。浏览器抓取需运行环境提供 WebSocket，缺少时可手动回填。
- 浅学使用短摘要。候选须明确确认才进正式简报和快照。没有可定位摘要时只生成标签模板，可拒绝或显式转为作者提示。模板、模型和作者提示在面板分开标明，早期数据可能缺少生成方式。

## 从 0.2.3 升级

沿用原数据目录、卡片与快照 schema 1。升级前建议备份整个插件数据目录。无需批量迁移，也不会自动修复损坏文件。报错时记录文件路径，保留原件，先在副本上恢复并重新检查。不要用空数组代替损坏记录。

人物草稿仅保留在当前面板会话的内存里。切卡、切书或点面板刷新可继续编辑。关闭或重载插件前请先保存。其他窗口修改同一条记录后，请复制需要保留的文字，重读最新版本再合并。简报和检查读取已保存的内容。其他窗口有操作时，请刷新后重新生成。

在项目内删除标签默认只处理本书。全局标签删除需传 `scope: "global"`，侧栏会显示使用它的书数和人物卡数。清理中断时，重试同一个删除操作。锁定人物正在使用该标签时，先核对是否应当解锁。

## 给写作 Agent 的接口

每个工具传工作区绝对路径 `dir`。用 `persona_status` 指定 `projectId` 获取本书记录。`summaryOnly: true` 可跳过卡片、约束和写法明细。

- 更新人物和约束时沿用读取到的 `revision`，也可传 `expectedRevision`。同时提供时两者都要匹配。缺失或过期会得到 `conflict-revision`。删除接口使用 `expectedRevision`。新建时省略 ID 和版本。解锁需单独提交 `unlock: true` 和 `status: "confirmed"`。
- `persona_brief` 和 `persona_check` 共用 `chapter`、`cast` 和 `includeDraft`。章号为正整数，留空时保留所有章界的规则。名单支持 ID、姓名和别名，同名请用 ID。默认包括正式卡及主角草稿。检查提供命中位置和上下文，归属不明或缺少章号时需要人工核对。暂不自动执行 `exceptions`。
- 简报的 `maxChars` 只约束 Markdown，取值 600–20,000，默认 6,000。铁律本身超出预算时保留全文并提示。默认详写最多八人，完整角色铁律见 `characterHardRules`，略写名单见 `omittedCast`。工具默认向模型呈现 Markdown，传 `format: "json"` 查看结构化结果。
- `persona_import` 的 `kind: "project"` 必须指定有效项目，`reference` 为共享参考库。重复导入补存原文还需 `retainOnRepeat: true`。文件和目录相对路径以工作区为准。`persona_scan_folder` 只读目录和文件元数据，随后将相同扫描选项、路径和 `planId` 传给 `persona_start_folder_import`。目录或文件标识、大小、时间变化时重新扫描。后台结果过大时，`persona_job_status` 传 `includeDetails: true` 查看明细。
- `persona_confirm_craft` 需传 `status: "confirmed"` 或 `"rejected"`，建议同时传 `expectedRevision`。无证据模板只有在作者明确同意后才传 `asAuthorHint: true`。同一决定可重试，已作决定的候选不会被迟到的相反请求改写。

例如，先读取本书人物卡，确认当前版本为 2 后，调用 `persona_save_card` 更新简介。请替换路径、项目 ID、人物 ID 和版本号。

```json
{
  "dir": "D:/Books",
  "projectId": "p_example",
  "card": { "personaId": "c_example", "summary": "习惯先看一眼出口。" },
  "expectedRevision": 2
}
```

## 导出给 kit

`persona_export_snapshot` 传 `previewOnly: true` 可先查看 `preview.warnings`。存在兼容风险时工具只返回预览。作者确认后将 `preview.snapshotId` 作为 `expectedSnapshotId` 再次调用，省略 `previewOnly`。导出内容变更时需重新预览。默认仅导出已确认或锁定的卡、全书及目标已导出的有效规则和已确认写法。导出不自动写入 kit。

kit 0.7.4–0.7.6 的本地模拟回读发现，导入变化快照可能重置旧人物确认状态，每人最多映射 20 条规则，检查用途和章界可能丢失。标签定义未包含在快照中。请先备份 kit 书库，导入后复核人物状态及写前简报。

## 边界

- 不做角色聊天（character）、不做全书文风（voice）、不做视觉（image）、不写正文。
- 不 import 其他小说包；导入解析器改编自 `dsh-novel-character`（MIT，同工作区），见 `THIRD_PARTY_NOTICES.md`。
- GPL/AGPL 项目只借设计，不复制代码；开源调研见方案第 12 节。

## 开发

```bash
npm test
npm run check
```

方案与验收：`docs/方案-persona-人设与最高约束-2026-11-29.md`。
