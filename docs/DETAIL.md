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

- 默认不保存整本原文：只存来源哈希、章节索引、短证据；打开“保留原文快照”才写 `source/`。
- 联网只调宿主 `ctx.web.search`，不爬登录/付费墙；0.1 不抓结果页全文。
- 学习候选一律 `candidate`，作者确认后才进 `persona_brief` 和 kit 快照。
- 所有写入 `.dsh-novel-persona/`；每实体一个文件 + `expectedRevision`，冲突不覆盖。

## 给写作 Agent 的接口

- `persona_brief(projectId, chapter?, cast?, maxChars?)`：写前简报（硬约束、角色声音、关系规则、写法提示、冲突）。
- `persona_check(projectId, text, chapter?)`：写后基础检查（0.1 只查说话禁忌/引号短语；完整 OOC 在 0.1.2）。
- `persona_export_snapshot(projectId)`：给 kit 的一次性快照，带 `personaRevision` + `hash`。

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
