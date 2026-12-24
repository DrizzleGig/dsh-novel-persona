window.__ModuleLoader__.load({
  id: "dsh-novel-persona",
  factory(require) {
    const React = require("react");
    const h = React.createElement;

    /* remote contract mirrors lib/remote-contract.js */
    const scalar = (v) => ({
      parse: (x) => { v(x); return x; },
      safeParse: (x) => { try { v(x); return { success: true, data: x }; } catch (e) { return { success: false, error: e }; } },
    });
    const sid = scalar((v) => { if (typeof v !== "string" || !v) throw new Error("bad sessionId"); });
    const obj = scalar((v) => { if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("bad options"); });
    const res = scalar((v) => { if (!v || typeof v !== "object") throw new Error("bad result"); });
    const codec = (t, s) => ({ mode: "strict", typeSymbol: t, create: () => s });
    const param = (n, s) => ({ name: n, wire: n, source: "json", codec: codec(n, s) });
    const invoke = (m, ps) => ({
      id: `dsh-novel-persona#personaPanel/${m}`,
      namespace: "personaPanel",
      service: "personaPanel",
      method: m,
      invocation: { kind: "direct" },
      parameters: [param("sessionId", sid), ...ps],
      result: codec("PersonaResult", res),
    });
    const REMOTE = {
      package: "dsh-novel-persona",
      descriptors: [
        invoke("status", []),
        invoke("panelSummary", [param("options", obj)]),
        invoke("listProjects", []),
        invoke("createProject", [param("options", obj)]),
        invoke("updateProject", [param("options", obj)]),
        invoke("deleteProject", [param("options", obj)]),
        invoke("listCards", [param("options", obj)]),
        invoke("getCard", [param("options", obj)]),
        invoke("saveCard", [param("options", obj)]),
        invoke("deleteCard", [param("options", obj)]),
        invoke("listTags", [param("options", obj)]),
        invoke("getTag", [param("options", obj)]),
        invoke("saveTag", [param("options", obj)]),
        invoke("deleteTag", [param("options", obj)]),
        invoke("listConstraints", [param("options", obj)]),
        invoke("saveConstraint", [param("options", obj)]),
        invoke("deleteConstraint", [param("options", obj)]),
        invoke("conflicts", [param("options", obj)]),
        invoke("listCraft", [param("options", obj)]),
        invoke("confirmCraft", [param("options", obj)]),
        invoke("brief", [param("options", obj)]),
        invoke("check", [param("options", obj)]),
        invoke("reviewHit", [param("options", obj)]),
        invoke("chapterModel", [param("options", obj)]),
        invoke("extractChanges", [param("options", obj)]),
        invoke("decideChange", [param("options", obj)]),
        invoke("exportSnapshot", [param("options", obj)]),
        invoke("previewSnapshot", [param("options", obj)]),
        invoke("listSnapshots", [param("options", obj)]),
        invoke("diffSnapshots", [param("options", obj)]),
        invoke("importText", [param("options", obj)]),
        invoke("importFile", [param("options", obj)]),
        invoke("importPath", [param("options", obj)]),
        invoke("scanFolder", [param("options", obj)]),
        invoke("startFolderImport", [param("options", obj)]),
        invoke("listWorks", [param("options", obj)]),
        invoke("listSearches", [param("options", obj)]),
        invoke("discover", [param("options", obj)]),
        invoke("addManualSearch", [param("options", obj)]),
        invoke("fetchUrl", [param("options", obj)]),
        invoke("browserLogin", [param("options", obj)]),
        invoke("browserStatus", []),
        invoke("browserCapture", [param("options", obj)]),
        invoke("browserSearch", [param("options", obj)]),
        invoke("browserCaptureBatch", [param("options", obj)]),
        invoke("listCaptures", [param("options", obj)]),
        invoke("browserStop", []),
        invoke("learn", [param("options", obj)]),
        invoke("jobStatus", [param("options", obj)]),
        invoke("cancelJob", [param("options", obj)]),
        invoke("listJobs", [param("options", obj)]),
        invoke("getSettings", []),
        invoke("saveSettings", [param("options", obj)]),
      ],
    };

    const VERSION = "0.2.6";
    const BG_THEMES = [
      { id: "auto", name: "跟随宿主", bg: "transparent" },
      { id: "paper", name: "素纸", bg: "#f7f6f2" },
      { id: "mint", name: "薄荷", bg: "#e8f3ec" },
      { id: "sky", name: "天青", bg: "#e7f1f7" },
      { id: "lavender", name: "薰衣草", bg: "#eeeaf7" },
      { id: "peach", name: "蜜桃", bg: "#f9ece4" },
      { id: "rose", name: "藕粉", bg: "#f8e9ee" },
      { id: "sand", name: "沙金", bg: "#f6f0df" },
      { id: "lemon", name: "柠檬", bg: "#f7f5dc" },
      { id: "sage", name: "鼠尾草", bg: "#edf0e6" },
      { id: "ice", name: "冰蓝", bg: "#e9f3f4" },
      { id: "lilac", name: "丁香", bg: "#f1ebf4" },
      { id: "coral", name: "珊瑚", bg: "#fbeae6" },
      { id: "seafoam", name: "海沫", bg: "#e6f2ee" },
      { id: "wheat", name: "麦田", bg: "#f7f1e2" },
      { id: "cloud", name: "云白", bg: "#f2f3f4" },
      { id: "blush", name: "胭脂", bg: "#fbe9e9" },
      { id: "stone", name: "石灰", bg: "#eceeee" },
      { id: "moss", name: "苔绿", bg: "#ebefe4" },
      { id: "ocean", name: "海盐", bg: "#e8f0f2" },
      { id: "plum", name: "梅子", bg: "#f3e9ef" },
    ];

    const ROLES = [
      ["protagonist", "主角"], ["deuteragonist", "第二主角"], ["supporting", "配角"],
      ["antagonist", "反派"], ["ally", "核心盟友"], ["mentor", "导师"],
      ["functional", "功能型"], ["ensemble", "群像轮换"], ["custom", "自定义"],
    ];
    const DIMENSIONS = [
      ["", "全部"], ["temperament", "气质底色"], ["moral", "道德坐标"], ["motivation", "核心驱动"],
      ["action", "行为风格"], ["social", "社交姿态"], ["emotion", "情感依恋"], ["stress", "压力反应"],
      ["flaw", "缺陷破绽"], ["speech", "说话方式"], ["arc", "成长弧光"], ["archetype", "主角原型"],
    ];
    const SCOPES = [["book", "本书铁律"], ["character", "角色底线"], ["relationship", "关系规则"], ["scene", "场景"]];
    const KINDS = [["taboo", "禁区"], ["value", "价值底线"], ["speech", "说话禁忌"], ["motive", "核心动机"], ["knowledge", "知识边界"], ["behavior", "行为规则"], ["relationship", "关系规则"], ["custom", "自定义"]];
    const STRENGTHS = [["hard", "硬约束"], ["strong", "强倾向"], ["soft", "偏好"]];
    const STRENGTH_LABEL = Object.fromEntries(STRENGTHS);
    const DIMENSION_LABEL = Object.fromEntries(DIMENSIONS.filter(([id]) => id));
    const DIMENSION_META = {
      temperament: { mark: "气", color: "#5b7f6a", soft: "rgba(91,127,106,.12)" },
      moral: { mark: "德", color: "#4f6f8f", soft: "rgba(79,111,143,.12)" },
      motivation: { mark: "驱", color: "#8a6a3f", soft: "rgba(138,106,63,.13)" },
      action: { mark: "行", color: "#9a5b4f", soft: "rgba(154,91,79,.12)" },
      social: { mark: "社", color: "#3f7d7a", soft: "rgba(63,125,122,.12)" },
      emotion: { mark: "情", color: "#9a5a6f", soft: "rgba(154,90,111,.12)" },
      stress: { mark: "压", color: "#9a6a3f", soft: "rgba(154,106,63,.12)" },
      flaw: { mark: "缺", color: "#6e5f8a", soft: "rgba(110,95,138,.13)" },
      speech: { mark: "言", color: "#4f5f8f", soft: "rgba(79,95,143,.12)" },
      arc: { mark: "弧", color: "#5f7f4f", soft: "rgba(95,127,79,.12)" },
      archetype: { mark: "型", color: "#8a6a8a", soft: "rgba(138,106,138,.12)" },
    };
    const BROWSER_ENGINES = [
      ["bing", "必应", "https://www.bing.com/search?q="],
      ["baidu", "百度", "https://www.baidu.com/s?wd="],
      ["qidian", "起点", "https://www.qidian.com/search?kw="],
      ["jjwxc", "晋江", "https://www.jjwxc.net/search.php?kw="],
      ["fanqie", "番茄", "https://fanqienovel.com/search?query="],
      ["zhihu", "知乎", "https://www.zhihu.com/search?type=content&q="],
    ];
    // Compact local fallback (id/label/dimension). The Host remains the source of
    // full tag details and custom tags; this only guarantees the browser can show
    // and check all built-in tags if a stale Remote/empty response occurs.
    const FALLBACK_TAGS = [
 {
  "id": "temperament.01",
  "label": "冷静",
  "dimension": "temperament"
 },
 {
  "id": "temperament.02",
  "label": "热血",
  "dimension": "temperament"
 },
 {
  "id": "temperament.03",
  "label": "温和",
  "dimension": "temperament"
 },
 {
  "id": "temperament.04",
  "label": "阴郁",
  "dimension": "temperament"
 },
 {
  "id": "temperament.05",
  "label": "疯批",
  "dimension": "temperament"
 },
 {
  "id": "temperament.06",
  "label": "疏离",
  "dimension": "temperament"
 },
 {
  "id": "temperament.07",
  "label": "张扬",
  "dimension": "temperament"
 },
 {
  "id": "temperament.08",
  "label": "克制",
  "dimension": "temperament"
 },
 {
  "id": "temperament.09",
  "label": "慵懒",
  "dimension": "temperament"
 },
 {
  "id": "temperament.10",
  "label": "锋利",
  "dimension": "temperament"
 },
 {
  "id": "temperament.11",
  "label": "憨直",
  "dimension": "temperament"
 },
 {
  "id": "temperament.12",
  "label": "狡黠",
  "dimension": "temperament"
 },
 {
  "id": "temperament.13",
  "label": "端庄",
  "dimension": "temperament"
 },
 {
  "id": "temperament.14",
  "label": "痞气",
  "dimension": "temperament"
 },
 {
  "id": "temperament.15",
  "label": "清冷",
  "dimension": "temperament"
 },
 {
  "id": "temperament.16",
  "label": "悲悯",
  "dimension": "temperament"
 },
 {
  "id": "temperament.17",
  "label": "厌世",
  "dimension": "temperament"
 },
 {
  "id": "temperament.18",
  "label": "天真",
  "dimension": "temperament"
 },
 {
  "id": "temperament.19",
  "label": "沉稳",
  "dimension": "temperament"
 },
 {
  "id": "temperament.20",
  "label": "跳脱",
  "dimension": "temperament"
 },
 {
  "id": "temperament.21",
  "label": "偏执",
  "dimension": "temperament"
 },
 {
  "id": "temperament.22",
  "label": "温吞",
  "dimension": "temperament"
 },
 {
  "id": "temperament.23",
  "label": "凌厉",
  "dimension": "temperament"
 },
 {
  "id": "temperament.24",
  "label": "散漫",
  "dimension": "temperament"
 },
 {
  "id": "temperament.25",
  "label": "神秘",
  "dimension": "temperament"
 },
 {
  "id": "temperament.26",
  "label": "质朴",
  "dimension": "temperament"
 },
 {
  "id": "temperament.27",
  "label": "贵气",
  "dimension": "temperament"
 },
 {
  "id": "temperament.28",
  "label": "野性",
  "dimension": "temperament"
 },
 {
  "id": "moral.01",
  "label": "守序善良",
  "dimension": "moral"
 },
 {
  "id": "moral.02",
  "label": "中立善良",
  "dimension": "moral"
 },
 {
  "id": "moral.03",
  "label": "混乱善良",
  "dimension": "moral"
 },
 {
  "id": "moral.04",
  "label": "守序中立",
  "dimension": "moral"
 },
 {
  "id": "moral.05",
  "label": "绝对中立",
  "dimension": "moral"
 },
 {
  "id": "moral.06",
  "label": "混乱中立",
  "dimension": "moral"
 },
 {
  "id": "moral.07",
  "label": "守序邪恶",
  "dimension": "moral"
 },
 {
  "id": "moral.08",
  "label": "中立邪恶",
  "dimension": "moral"
 },
 {
  "id": "moral.09",
  "label": "混乱邪恶",
  "dimension": "moral"
 },
 {
  "id": "moral.10",
  "label": "利他",
  "dimension": "moral"
 },
 {
  "id": "moral.11",
  "label": "利己",
  "dimension": "moral"
 },
 {
  "id": "moral.12",
  "label": "功利",
  "dimension": "moral"
 },
 {
  "id": "moral.13",
  "label": "原则主义",
  "dimension": "moral"
 },
 {
  "id": "moral.14",
  "label": "结果主义",
  "dimension": "moral"
 },
 {
  "id": "moral.15",
  "label": "有仇必报",
  "dimension": "moral"
 },
 {
  "id": "moral.16",
  "label": "以德报怨",
  "dimension": "moral"
 },
 {
  "id": "moral.17",
  "label": "偏私",
  "dimension": "moral"
 },
 {
  "id": "moral.18",
  "label": "大义灭亲",
  "dimension": "moral"
 },
 {
  "id": "moral.19",
  "label": "道德洁癖",
  "dimension": "moral"
 },
 {
  "id": "moral.20",
  "label": "灰色手段",
  "dimension": "moral"
 },
 {
  "id": "moral.21",
  "label": "不伤无辜",
  "dimension": "moral"
 },
 {
  "id": "moral.22",
  "label": "弱肉强食",
  "dimension": "moral"
 },
 {
  "id": "moral.23",
  "label": "众生平等",
  "dimension": "moral"
 },
 {
  "id": "moral.24",
  "label": "忠于承诺",
  "dimension": "moral"
 },
 {
  "id": "motivation.01",
  "label": "复仇",
  "dimension": "motivation"
 },
 {
  "id": "motivation.02",
  "label": "守护",
  "dimension": "motivation"
 },
 {
  "id": "motivation.03",
  "label": "求生",
  "dimension": "motivation"
 },
 {
  "id": "motivation.04",
  "label": "野心",
  "dimension": "motivation"
 },
 {
  "id": "motivation.05",
  "label": "求知",
  "dimension": "motivation"
 },
 {
  "id": "motivation.06",
  "label": "自由",
  "dimension": "motivation"
 },
 {
  "id": "motivation.07",
  "label": "赎罪",
  "dimension": "motivation"
 },
 {
  "id": "motivation.08",
  "label": "归属",
  "dimension": "motivation"
 },
 {
  "id": "motivation.09",
  "label": "证明自己",
  "dimension": "motivation"
 },
 {
  "id": "motivation.10",
  "label": "约定",
  "dimension": "motivation"
 },
 {
  "id": "motivation.11",
  "label": "爱",
  "dimension": "motivation"
 },
 {
  "id": "motivation.12",
  "label": "权力",
  "dimension": "motivation"
 },
 {
  "id": "motivation.13",
  "label": "财富",
  "dimension": "motivation"
 },
 {
  "id": "motivation.14",
  "label": "长生",
  "dimension": "motivation"
 },
 {
  "id": "motivation.15",
  "label": "真相",
  "dimension": "motivation"
 },
 {
  "id": "motivation.16",
  "label": "正义",
  "dimension": "motivation"
 },
 {
  "id": "motivation.17",
  "label": "家族",
  "dimension": "motivation"
 },
 {
  "id": "motivation.18",
  "label": "师门",
  "dimension": "motivation"
 },
 {
  "id": "motivation.19",
  "label": "信仰",
  "dimension": "motivation"
 },
 {
  "id": "motivation.20",
  "label": "执念",
  "dimension": "motivation"
 },
 {
  "id": "motivation.21",
  "label": "好奇",
  "dimension": "motivation"
 },
 {
  "id": "motivation.22",
  "label": "安全感",
  "dimension": "motivation"
 },
 {
  "id": "motivation.23",
  "label": "被看见",
  "dimension": "motivation"
 },
 {
  "id": "motivation.24",
  "label": "弥补遗憾",
  "dimension": "motivation"
 },
 {
  "id": "motivation.25",
  "label": "打破规则",
  "dimension": "motivation"
 },
 {
  "id": "motivation.26",
  "label": "回家",
  "dimension": "motivation"
 },
 {
  "id": "action.01",
  "label": "谋定后动",
  "dimension": "action"
 },
 {
  "id": "action.02",
  "label": "直觉冲动",
  "dimension": "action"
 },
 {
  "id": "action.03",
  "label": "正面碾压",
  "dimension": "action"
 },
 {
  "id": "action.04",
  "label": "借势布局",
  "dimension": "action"
 },
 {
  "id": "action.05",
  "label": "示弱钓鱼",
  "dimension": "action"
 },
 {
  "id": "action.06",
  "label": "极端执行",
  "dimension": "action"
 },
 {
  "id": "action.07",
  "label": "谨慎试探",
  "dimension": "action"
 },
 {
  "id": "action.08",
  "label": "先发制人",
  "dimension": "action"
 },
 {
  "id": "action.09",
  "label": "后发制人",
  "dimension": "action"
 },
 {
  "id": "action.10",
  "label": "以退为进",
  "dimension": "action"
 },
 {
  "id": "action.11",
  "label": "斩草除根",
  "dimension": "action"
 },
 {
  "id": "action.12",
  "label": "留有余地",
  "dimension": "action"
 },
 {
  "id": "action.13",
  "label": "单打独斗",
  "dimension": "action"
 },
 {
  "id": "action.14",
  "label": "借力打力",
  "dimension": "action"
 },
 {
  "id": "action.15",
  "label": "规则内博弈",
  "dimension": "action"
 },
 {
  "id": "action.16",
  "label": "掀桌",
  "dimension": "action"
 },
 {
  "id": "action.17",
  "label": "隐忍",
  "dimension": "action"
 },
 {
  "id": "action.18",
  "label": "爆发",
  "dimension": "action"
 },
 {
  "id": "action.19",
  "label": "迂回",
  "dimension": "action"
 },
 {
  "id": "action.20",
  "label": "直球",
  "dimension": "action"
 },
 {
  "id": "action.21",
  "label": "精细",
  "dimension": "action"
 },
 {
  "id": "action.22",
  "label": "粗放",
  "dimension": "action"
 },
 {
  "id": "action.23",
  "label": "风险偏好",
  "dimension": "action"
 },
 {
  "id": "action.24",
  "label": "风险厌恶",
  "dimension": "action"
 },
 {
  "id": "action.25",
  "label": "计划控",
  "dimension": "action"
 },
 {
  "id": "action.26",
  "label": "即兴",
  "dimension": "action"
 },
 {
  "id": "action.27",
  "label": "拖延",
  "dimension": "action"
 },
 {
  "id": "action.28",
  "label": "雷厉风行",
  "dimension": "action"
 },
 {
  "id": "action.29",
  "label": "慢热",
  "dimension": "action"
 },
 {
  "id": "action.30",
  "label": "反复横跳",
  "dimension": "action"
 },
 {
  "id": "social.01",
  "label": "强势支配",
  "dimension": "social"
 },
 {
  "id": "social.02",
  "label": "平等合作",
  "dimension": "social"
 },
 {
  "id": "social.03",
  "label": "讨好回避",
  "dimension": "social"
 },
 {
  "id": "social.04",
  "label": "毒舌",
  "dimension": "social"
 },
 {
  "id": "social.05",
  "label": "寡言",
  "dimension": "social"
 },
 {
  "id": "social.06",
  "label": "操控",
  "dimension": "social"
 },
 {
  "id": "social.07",
  "label": "护短",
  "dimension": "social"
 },
 {
  "id": "social.08",
  "label": "边界感强",
  "dimension": "social"
 },
 {
  "id": "social.09",
  "label": "黏人",
  "dimension": "social"
 },
 {
  "id": "social.10",
  "label": "疏离",
  "dimension": "social"
 },
 {
  "id": "social.11",
  "label": "观察型",
  "dimension": "social"
 },
 {
  "id": "social.12",
  "label": "自来熟",
  "dimension": "social"
 },
 {
  "id": "social.13",
  "label": "礼貌疏远",
  "dimension": "social"
 },
 {
  "id": "social.14",
  "label": "咄咄逼人",
  "dimension": "social"
 },
 {
  "id": "social.15",
  "label": "以柔克刚",
  "dimension": "social"
 },
 {
  "id": "social.16",
  "label": "仗义",
  "dimension": "social"
 },
 {
  "id": "social.17",
  "label": "凉薄",
  "dimension": "social"
 },
 {
  "id": "social.18",
  "label": "重情",
  "dimension": "social"
 },
 {
  "id": "social.19",
  "label": "恩怨分明",
  "dimension": "social"
 },
 {
  "id": "social.20",
  "label": "不记仇",
  "dimension": "social"
 },
 {
  "id": "social.21",
  "label": "慕强",
  "dimension": "social"
 },
 {
  "id": "social.22",
  "label": "怜弱",
  "dimension": "social"
 },
 {
  "id": "social.23",
  "label": "社恐",
  "dimension": "social"
 },
 {
  "id": "social.24",
  "label": "社牛",
  "dimension": "social"
 },
 {
  "id": "social.25",
  "label": "领导者",
  "dimension": "social"
 },
 {
  "id": "social.26",
  "label": "跟随者",
  "dimension": "social"
 },
 {
  "id": "social.27",
  "label": "独狼",
  "dimension": "social"
 },
 {
  "id": "social.28",
  "label": "黏合剂",
  "dimension": "social"
 },
 {
  "id": "emotion.01",
  "label": "外放",
  "dimension": "emotion"
 },
 {
  "id": "emotion.02",
  "label": "内敛",
  "dimension": "emotion"
 },
 {
  "id": "emotion.03",
  "label": "口是心非",
  "dimension": "emotion"
 },
 {
  "id": "emotion.04",
  "label": "回避型",
  "dimension": "emotion"
 },
 {
  "id": "emotion.05",
  "label": "焦虑型",
  "dimension": "emotion"
 },
 {
  "id": "emotion.06",
  "label": "安全型",
  "dimension": "emotion"
 },
 {
  "id": "emotion.07",
  "label": "恐惧型",
  "dimension": "emotion"
 },
 {
  "id": "emotion.08",
  "label": "慢热",
  "dimension": "emotion"
 },
 {
  "id": "emotion.09",
  "label": "占有欲",
  "dimension": "emotion"
 },
 {
  "id": "emotion.10",
  "label": "控制欲",
  "dimension": "emotion"
 },
 {
  "id": "emotion.11",
  "label": "依赖",
  "dimension": "emotion"
 },
 {
  "id": "emotion.12",
  "label": "独立",
  "dimension": "emotion"
 },
 {
  "id": "emotion.13",
  "label": "多疑",
  "dimension": "emotion"
 },
 {
  "id": "emotion.14",
  "label": "轻信",
  "dimension": "emotion"
 },
 {
  "id": "emotion.15",
  "label": "深情",
  "dimension": "emotion"
 },
 {
  "id": "emotion.16",
  "label": "薄情",
  "dimension": "emotion"
 },
 {
  "id": "emotion.17",
  "label": "念旧",
  "dimension": "emotion"
 },
 {
  "id": "emotion.18",
  "label": "向前看",
  "dimension": "emotion"
 },
 {
  "id": "emotion.19",
  "label": "容易心软",
  "dimension": "emotion"
 },
 {
  "id": "emotion.20",
  "label": "铁石心肠",
  "dimension": "emotion"
 },
 {
  "id": "emotion.21",
  "label": "浪漫",
  "dimension": "emotion"
 },
 {
  "id": "emotion.22",
  "label": "务实",
  "dimension": "emotion"
 },
 {
  "id": "emotion.23",
  "label": "害羞",
  "dimension": "emotion"
 },
 {
  "id": "emotion.24",
  "label": "坦荡",
  "dimension": "emotion"
 },
 {
  "id": "emotion.25",
  "label": "压抑",
  "dimension": "emotion"
 },
 {
  "id": "emotion.26",
  "label": "爆发型",
  "dimension": "emotion"
 },
 {
  "id": "emotion.27",
  "label": "补偿型",
  "dimension": "emotion"
 },
 {
  "id": "emotion.28",
  "label": "救赎型",
  "dimension": "emotion"
 },
 {
  "id": "stress.01",
  "label": "战斗",
  "dimension": "stress"
 },
 {
  "id": "stress.02",
  "label": "逃跑",
  "dimension": "stress"
 },
 {
  "id": "stress.03",
  "label": "冻结",
  "dimension": "stress"
 },
 {
  "id": "stress.04",
  "label": "讨好",
  "dimension": "stress"
 },
 {
  "id": "stress.05",
  "label": "理性拆解",
  "dimension": "stress"
 },
 {
  "id": "stress.06",
  "label": "自毁",
  "dimension": "stress"
 },
 {
  "id": "stress.07",
  "label": "迁怒",
  "dimension": "stress"
 },
 {
  "id": "stress.08",
  "label": "孤立",
  "dimension": "stress"
 },
 {
  "id": "stress.09",
  "label": "寻求支持",
  "dimension": "stress"
 },
 {
  "id": "stress.10",
  "label": "硬扛",
  "dimension": "stress"
 },
 {
  "id": "stress.11",
  "label": "崩溃",
  "dimension": "stress"
 },
 {
  "id": "stress.12",
  "label": "麻木",
  "dimension": "stress"
 },
 {
  "id": "stress.13",
  "label": "暴怒",
  "dimension": "stress"
 },
 {
  "id": "stress.14",
  "label": "冷处理",
  "dimension": "stress"
 },
 {
  "id": "stress.15",
  "label": "过度计划",
  "dimension": "stress"
 },
 {
  "id": "stress.16",
  "label": "冒险",
  "dimension": "stress"
 },
 {
  "id": "stress.17",
  "label": "弃子",
  "dimension": "stress"
 },
 {
  "id": "stress.18",
  "label": "保护他人",
  "dimension": "stress"
 },
 {
  "id": "stress.19",
  "label": "说谎",
  "dimension": "stress"
 },
 {
  "id": "stress.20",
  "label": "坦白",
  "dimension": "stress"
 },
 {
  "id": "flaw.01",
  "label": "傲慢",
  "dimension": "flaw"
 },
 {
  "id": "flaw.02",
  "label": "多疑",
  "dimension": "flaw"
 },
 {
  "id": "flaw.03",
  "label": "心软",
  "dimension": "flaw"
 },
 {
  "id": "flaw.04",
  "label": "执念",
  "dimension": "flaw"
 },
 {
  "id": "flaw.05",
  "label": "自卑",
  "dimension": "flaw"
 },
 {
  "id": "flaw.06",
  "label": "控制欲",
  "dimension": "flaw"
 },
 {
  "id": "flaw.07",
  "label": "逃避",
  "dimension": "flaw"
 },
 {
  "id": "flaw.08",
  "label": "冲动",
  "dimension": "flaw"
 },
 {
  "id": "flaw.09",
  "label": "轻信",
  "dimension": "flaw"
 },
 {
  "id": "flaw.10",
  "label": "道德洁癖",
  "dimension": "flaw"
 },
 {
  "id": "flaw.11",
  "label": "优柔寡断",
  "dimension": "flaw"
 },
 {
  "id": "flaw.12",
  "label": "刚愎自用",
  "dimension": "flaw"
 },
 {
  "id": "flaw.13",
  "label": "记仇",
  "dimension": "flaw"
 },
 {
  "id": "flaw.14",
  "label": "嗜杀",
  "dimension": "flaw"
 },
 {
  "id": "flaw.15",
  "label": "贪财",
  "dimension": "flaw"
 },
 {
  "id": "flaw.16",
  "label": "好色",
  "dimension": "flaw"
 },
 {
  "id": "flaw.17",
  "label": "酗酒",
  "dimension": "flaw"
 },
 {
  "id": "flaw.18",
  "label": "赌性",
  "dimension": "flaw"
 },
 {
  "id": "flaw.19",
  "label": "虚荣",
  "dimension": "flaw"
 },
 {
  "id": "flaw.20",
  "label": "嫉妒",
  "dimension": "flaw"
 },
 {
  "id": "flaw.21",
  "label": "冷漠",
  "dimension": "flaw"
 },
 {
  "id": "flaw.22",
  "label": "讨好",
  "dimension": "flaw"
 },
 {
  "id": "flaw.23",
  "label": "自毁",
  "dimension": "flaw"
 },
 {
  "id": "flaw.24",
  "label": "嘴硬",
  "dimension": "flaw"
 },
 {
  "id": "flaw.25",
  "label": "路痴",
  "dimension": "flaw"
 },
 {
  "id": "flaw.26",
  "label": "社恐",
  "dimension": "flaw"
 },
 {
  "id": "flaw.27",
  "label": "迟钝",
  "dimension": "flaw"
 },
 {
  "id": "flaw.28",
  "label": "过度保护",
  "dimension": "flaw"
 },
 {
  "id": "flaw.29",
  "label": "不信任",
  "dimension": "flaw"
 },
 {
  "id": "flaw.30",
  "label": "无安全感",
  "dimension": "flaw"
 },
 {
  "id": "speech.01",
  "label": "短句",
  "dimension": "speech"
 },
 {
  "id": "speech.02",
  "label": "长句",
  "dimension": "speech"
 },
 {
  "id": "speech.03",
  "label": "文言",
  "dimension": "speech"
 },
 {
  "id": "speech.04",
  "label": "口语",
  "dimension": "speech"
 },
 {
  "id": "speech.05",
  "label": "毒舌",
  "dimension": "speech"
 },
 {
  "id": "speech.06",
  "label": "敬语",
  "dimension": "speech"
 },
 {
  "id": "speech.07",
  "label": "命令式",
  "dimension": "speech"
 },
 {
  "id": "speech.08",
  "label": "反问",
  "dimension": "speech"
 },
 {
  "id": "speech.09",
  "label": "沉默",
  "dimension": "speech"
 },
 {
  "id": "speech.10",
  "label": "口癖",
  "dimension": "speech"
 },
 {
  "id": "speech.11",
  "label": "称呼习惯",
  "dimension": "speech"
 },
 {
  "id": "speech.12",
  "label": "少用形容词",
  "dimension": "speech"
 },
 {
  "id": "speech.13",
  "label": "爱用比喻",
  "dimension": "speech"
 },
 {
  "id": "speech.14",
  "label": "爱掉书袋",
  "dimension": "speech"
 },
 {
  "id": "speech.15",
  "label": "直白",
  "dimension": "speech"
 },
 {
  "id": "speech.16",
  "label": "委婉",
  "dimension": "speech"
 },
 {
  "id": "speech.17",
  "label": "阴阳怪气",
  "dimension": "speech"
 },
 {
  "id": "speech.18",
  "label": "温柔",
  "dimension": "speech"
 },
 {
  "id": "speech.19",
  "label": "冷硬",
  "dimension": "speech"
 },
 {
  "id": "speech.20",
  "label": "语速快",
  "dimension": "speech"
 },
 {
  "id": "speech.21",
  "label": "语速慢",
  "dimension": "speech"
 },
 {
  "id": "speech.22",
  "label": "结巴",
  "dimension": "speech"
 },
 {
  "id": "speech.23",
  "label": "自言自语",
  "dimension": "speech"
 },
 {
  "id": "speech.24",
  "label": "爱打断",
  "dimension": "speech"
 },
 {
  "id": "speech.25",
  "label": "不爱解释",
  "dimension": "speech"
 },
 {
  "id": "speech.26",
  "label": "爱说教",
  "dimension": "speech"
 },
 {
  "id": "speech.27",
  "label": "爱开玩笑",
  "dimension": "speech"
 },
 {
  "id": "speech.28",
  "label": "不会撒谎",
  "dimension": "speech"
 },
 {
  "id": "speech.29",
  "label": "撒谎不眨眼",
  "dimension": "speech"
 },
 {
  "id": "speech.30",
  "label": "爱用典故",
  "dimension": "speech"
 },
 {
  "id": "arc.01",
  "label": "冷漠→守护",
  "dimension": "arc"
 },
 {
  "id": "arc.02",
  "label": "天真→清醒",
  "dimension": "arc"
 },
 {
  "id": "arc.03",
  "label": "懦弱→担当",
  "dimension": "arc"
 },
 {
  "id": "arc.04",
  "label": "复仇→放下",
  "dimension": "arc"
 },
 {
  "id": "arc.05",
  "label": "利己→利他",
  "dimension": "arc"
 },
 {
  "id": "arc.06",
  "label": "守序→质疑",
  "dimension": "arc"
 },
 {
  "id": "arc.07",
  "label": "混乱→建立",
  "dimension": "arc"
 },
 {
  "id": "arc.08",
  "label": "自卑→自信",
  "dimension": "arc"
 },
 {
  "id": "arc.09",
  "label": "傲慢→谦卑",
  "dimension": "arc"
 },
 {
  "id": "arc.10",
  "label": "依赖→独立",
  "dimension": "arc"
 },
 {
  "id": "arc.11",
  "label": "逃避→面对",
  "dimension": "arc"
 },
 {
  "id": "arc.12",
  "label": "仇恨→理解",
  "dimension": "arc"
 },
 {
  "id": "arc.13",
  "label": "工具人→自我",
  "dimension": "arc"
 },
 {
  "id": "arc.14",
  "label": "理想→现实",
  "dimension": "arc"
 },
 {
  "id": "arc.15",
  "label": "现实→理想",
  "dimension": "arc"
 },
 {
  "id": "arc.16",
  "label": "孤独→连接",
  "dimension": "arc"
 },
 {
  "id": "arc.17",
  "label": "暴戾→克制",
  "dimension": "arc"
 },
 {
  "id": "arc.18",
  "label": "克制→爆发",
  "dimension": "arc"
 },
 {
  "id": "arc.19",
  "label": "迷茫→信念",
  "dimension": "arc"
 },
 {
  "id": "arc.20",
  "label": "信念→崩塌",
  "dimension": "arc"
 },
 {
  "id": "archetype.01",
  "label": "废柴逆袭",
  "dimension": "archetype"
 },
 {
  "id": "archetype.02",
  "label": "天才流",
  "dimension": "archetype"
 },
 {
  "id": "archetype.03",
  "label": "重生",
  "dimension": "archetype"
 },
 {
  "id": "archetype.04",
  "label": "穿越",
  "dimension": "archetype"
 },
 {
  "id": "archetype.05",
  "label": "系统",
  "dimension": "archetype"
 },
 {
  "id": "archetype.06",
  "label": "马甲",
  "dimension": "archetype"
 },
 {
  "id": "archetype.07",
  "label": "团宠",
  "dimension": "archetype"
 },
 {
  "id": "archetype.08",
  "label": "美强惨",
  "dimension": "archetype"
 },
 {
  "id": "archetype.09",
  "label": "病娇",
  "dimension": "archetype"
 },
 {
  "id": "archetype.10",
  "label": "忠犬",
  "dimension": "archetype"
 },
 {
  "id": "archetype.11",
  "label": "白月光",
  "dimension": "archetype"
 },
 {
  "id": "archetype.12",
  "label": "朱砂痣",
  "dimension": "archetype"
 },
 {
  "id": "archetype.13",
  "label": "黑月光",
  "dimension": "archetype"
 },
 {
  "id": "archetype.14",
  "label": "疯批美人",
  "dimension": "archetype"
 },
 {
  "id": "archetype.15",
  "label": "高岭之花",
  "dimension": "archetype"
 },
 {
  "id": "archetype.16",
  "label": "狐狸精",
  "dimension": "archetype"
 },
 {
  "id": "archetype.17",
  "label": "绿茶",
  "dimension": "archetype"
 },
 {
  "id": "archetype.18",
  "label": "白莲花",
  "dimension": "archetype"
 },
 {
  "id": "archetype.19",
  "label": "圣母",
  "dimension": "archetype"
 },
 {
  "id": "archetype.20",
  "label": "圣父",
  "dimension": "archetype"
 },
 {
  "id": "archetype.21",
  "label": "龙傲天",
  "dimension": "archetype"
 },
 {
  "id": "archetype.22",
  "label": "玛丽苏",
  "dimension": "archetype"
 },
 {
  "id": "archetype.23",
  "label": "万人迷",
  "dimension": "archetype"
 },
 {
  "id": "archetype.24",
  "label": "扫把星",
  "dimension": "archetype"
 },
 {
  "id": "archetype.25",
  "label": "天选之子",
  "dimension": "archetype"
 },
 {
  "id": "archetype.26",
  "label": "反派BOSS",
  "dimension": "archetype"
 },
 {
  "id": "archetype.27",
  "label": "幕后黑手",
  "dimension": "archetype"
 },
 {
  "id": "archetype.28",
  "label": "扮猪吃虎",
  "dimension": "archetype"
 },
 {
  "id": "archetype.29",
  "label": "大器晚成",
  "dimension": "archetype"
 },
 {
  "id": "archetype.30",
  "label": "少年感",
  "dimension": "archetype"
 },
 {
  "id": "archetype.31",
  "label": "爹系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.32",
  "label": "妈系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.33",
  "label": "姐系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.34",
  "label": "妹系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.35",
  "label": "犬系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.36",
  "label": "猫系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.37",
  "label": "狼系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.38",
  "label": "狐系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.39",
  "label": "蛇系",
  "dimension": "archetype"
 },
 {
  "id": "archetype.40",
  "label": "病弱",
  "dimension": "archetype"
 }
];

    // Keep the host's surfaces and typography, with a consistent ink-blue action color.
    const C = {
      ink: "var(--dsw-alias-label-primary,#202f43)",
      muted: "var(--dsw-alias-label-secondary,#52647b)",
      faint: "var(--dsw-alias-label-secondary,#617086)",
      line: "var(--dsw-alias-border-l1,#dde4ed)",
      line2: "var(--dsw-alias-border-l2,#bdcbd9)",
      card: "var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-l1,#fff))",
      soft: "var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-l2,#f0f4f9))",
      accent: "var(--dsw-alias-brand-primary,#305e8c)",
      accentSoft: "color-mix(in srgb, var(--dsw-alias-brand-primary,#305e8c) 10%, var(--dsw-alias-bg-layer-1,#fff))",
      danger: "color-mix(in srgb, #e94257 68%, var(--dsw-alias-label-primary,#192536))",
      ok: "color-mix(in srgb, #009879 61%, var(--dsw-alias-label-primary,#192536))",
      warn: "color-mix(in srgb, #c57c08 60%, var(--dsw-alias-label-primary,#192536))",
      sans: '"Microsoft YaHei","PingFang SC",system-ui,sans-serif',
    };
    const STATUS = { draft: "草稿", confirmed: "已确认", locked: "已锁定" };
    const roleName = id => ROLES.find(row => row[0] === id)?.[1] || id;

    const paths = {
      persona: "M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM2 8h4M2 16h4M15 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM8.5 17c.4-4.8 7.6-4.8 8 0",
      book: "M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14",
      plus: "M5 12h14M12 5v14",
      refresh: "M20 10a8 8 0 1 0-.8 6M20 4v6h-6",
      search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15 15l6 6",
      back: "M10 5l-7 7 7 7M3 12h18",
      next: "m9 6 6 6-6 6",
      copy: "M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Zm6-4V2H3v14",
      check: "m5 12 5 5L20 6",
      more: "M5 12h.5m6.25 0h.5m6.25 0h.5",
      close: "M6 6l12 12M18 6 6 18",
    };
    function icon(name, size = 16) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
        strokeWidth: name === "more" ? 3.5 : 1.8, strokeLinecap: "round", strokeLinejoin: "round",
        "aria-hidden": true, style: { flex: "none", verticalAlign: "middle" } }, h("path", { d: paths[name] }));
    }

    const S = {
      root: { height: "100%", display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0, lineHeight: 1.6, color: C.ink, fontFamily: C.sans, fontSize: 13, boxSizing: "border-box" },
      row: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" },
      card: { border: `1px solid ${C.line}`, background: C.card, borderRadius: 12, padding: 12, marginBottom: 10 },
      title: { margin: 0, fontSize: 16, letterSpacing: 0.4 },
      sub: { color: C.muted, fontSize: 11, margin: "2px 0 8px" },
      input: { flex: 1, width: "100%", minWidth: 60, minHeight: 33, border: `1px solid ${C.line}`, background: C.card, color: C.ink, borderRadius: 7, padding: "5px 7px", fontSize: 12, fontFamily: C.sans, boxSizing: "border-box" },
      area: { width: "100%", border: `1px solid ${C.line}`, background: C.card, color: C.ink, borderRadius: 7, padding: "6px 7px", fontSize: 12, minHeight: 54, resize: "vertical", fontFamily: C.sans, boxSizing: "border-box" },
      primary: { border: 0, background: C.accent, color: "var(--dsw-alias-label-on-color,#fff)", fontWeight: 600, borderRadius: 7, padding: "5px 10px", fontSize: 12, cursor: "pointer", fontFamily: C.sans },
      ghost: { border: `1px solid ${C.line}`, background: C.card, color: C.ink, borderRadius: 7, padding: "4px 8px", fontSize: 12, cursor: "pointer", fontFamily: C.sans },
      danger: { border: `1px solid ${C.line}`, background: C.card, color: C.danger, borderRadius: 7, padding: "4px 8px", fontSize: 12, cursor: "pointer", fontFamily: C.sans },
      chip: (on) => ({ display: "inline-block", border: `1px solid ${on ? C.accent : C.line}`, background: on ? C.accentSoft : C.card, color: on ? C.accent : C.ink, borderRadius: 999, padding: "2px 7px", fontSize: 11, margin: "2px 3px 2px 0" }),
      tab: on => ({ flex: 1, color: on ? C.accent : C.muted, fontWeight: on ? 700 : 500, cursor: "pointer",
        fontSize: 13, fontFamily: C.sans, border: 0, background: "none", padding: "8px 0",
        borderBottom: "2px solid " + (on ? C.accent : "transparent") }),
      label: { color: C.muted, fontSize: 12, margin: "8px 0 4px" },
      checkRow: { display: "flex", alignItems: "center", gap: 4, padding: "2px 0", fontSize: 11.5, cursor: "pointer" },
      section: { borderTop: `1px solid ${C.line}`, marginTop: 6, paddingTop: 5 },
      sectionTitle: { display: "flex", alignItems: "center", gap: 5, color: C.muted, fontSize: 11, fontWeight: 600, marginBottom: 3 },
      pre: { whiteSpace: "pre-wrap", wordBreak: "break-word", background: C.soft, border: `1px solid ${C.line}`, borderRadius: 8, padding: 8, fontSize: 11.5, lineHeight: 1.55, maxHeight: 260, overflow: "auto", margin: "6px 0" },
      small: { color: C.faint, fontSize: 12 },
      error: { border: `1px solid ${C.danger}`, background: C.card, color: C.danger, borderRadius: 8, padding: 7, marginBottom: 8 },
      notice: { border: `1px solid ${C.ok}`, background: C.card, color: C.ok, borderRadius: 8, padding: 7, marginBottom: 8 },
    };

    const PANEL_CSS = `
      .np-panel * { box-sizing:border-box; min-width:0; }
      .np-panel { overflow-wrap:anywhere; container-type:inline-size; }
      .np-panel { --np-tint:color-mix(in srgb, ${C.ink} 4%, ${C.card}); }
      .np-panel .np-fact { border-left:3px solid ${C.accent}; background:var(--np-tint); border-radius:3px 9px 9px 3px; padding:8px; margin-top:8px; }
      .np-panel .np-milestones { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; margin:6px 0; }
      .np-panel .np-milestones label { display:grid; gap:3px; font-size:11px !important; }
      .np-panel .np-modes { display:flex; gap:4px; border-radius:10px; background:var(--np-tint); padding:4px; margin:0 0 8px; }
      .np-panel .np-modes button { flex:1; background:none; border:1px solid transparent; border-radius:7px; color:${C.muted}; font-weight:600; }
      .np-panel .np-modes [aria-pressed=true] { background:${C.card}; color:${C.accent}; border-color:${C.line}; box-shadow:0 1px 3px #14294010; }
      .np-panel .np-quote { background:var(--np-tint); border-left:3px solid ${C.line2}; padding:9px; margin:7px 0; border-radius:8px; white-space:pre-wrap; }
      .np-panel .np-quote mark { background:${C.accentSoft}; color:${C.accent}; font-weight:700; text-decoration:underline; }
      .np-panel [data-range] summary { padding-block:5px; }
      .np-panel [data-changes], .np-panel [data-verdict] { padding-top:10px !important; margin-top:10px !important; }
      .np-panel [hidden] { display:none !important; }
      .np-panel :is(input,textarea)::placeholder { color:${C.muted}; opacity:.85; }
      .np-panel select option { background:${C.card}; color:${C.ink}; }
      .np-panel button, .np-panel summary { cursor:pointer; font:inherit; }
      .np-panel button { display:inline-flex; align-items:center; justify-content:center; gap:5px; min-height:30px; max-width:100%; }
      .np-panel button:disabled { cursor:not-allowed; opacity:.52; }
      .np-panel button:enabled:hover { filter:brightness(.96); box-shadow:inset 0 0 0 1px ${C.accent}; }
      .np-panel button:active:enabled { transform:translateY(1px); }
      .np-panel :is(button,input,textarea,select,summary,a):focus-visible, .np-open:focus-visible {
        outline:2px solid ${C.accent}; outline-offset:1px;
      }
      .np-panel :is(input,select,textarea) { max-width:100%; }
      .np-panel input[type=checkbox] { width:15px; height:15px; accent-color:${C.accent}; flex:none; cursor:pointer; }
      .np-panel summary { padding:5px 0; }
      .np-head { flex:none; background:${C.card}; border-bottom:1px solid ${C.line}; }
      .np-toolbar { display:flex; align-items:center; gap:6px; padding:10px 12px 6px; }
      .np-nav { display:flex; padding:0 8px; }
      .np-panel .np-nav button:hover:enabled { background:${C.soft} !important; box-shadow:none; }
      .np-body { padding:12px; flex:1; min-height:0; overflow:auto; scroll-padding-block:8px 64px; overscroll-behavior:contain; }
      .np-intro { padding:22px 16px; background:linear-gradient(145deg,${C.accentSoft},${C.card}); border:1px solid ${C.line}; border-radius:14px; }
      .np-avatar { display:grid; place-items:center; flex:none; width:38px; height:38px; border-radius:12px; color:${C.accent}; background:${C.accentSoft}; font-size:17px; font-weight:600; }
      .np-person { width:100%; padding:12px 10px; text-align:left; color:${C.ink}; border:none; border-top:1px solid ${C.line}; background:${C.card}; }
      .np-panel .np-person { gap:10px; }
      .np-panel .np-person:enabled:hover { background:${C.accentSoft}; filter:none; box-shadow:inset 3px 0 ${C.accent}; }
      .np-panel .np-person:focus-visible { outline-offset:-3px; }
      .np-person:first-child { border-top:0; }
      .np-cut { display:block; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
      .np-actions { position:sticky; bottom:-12px; box-shadow:0 -6px 8px -6px #1a335020; background:${C.card}; border-top:1px solid ${C.line}; padding:9px 0; margin-top:12px; }
      .np-panel .np-actions button { min-height:34px; }
      .np-panel .np-actions button:first-child { flex:1; }
      .np-panel .np-actions button + button { font-size:11px; }
      .np-toolbar svg { color:${C.accent}; }
      .np-tag-bar { position:sticky; top:-12px; z-index:1; padding:10px; margin:-12px -12px 10px; background:${C.card}; border-bottom:1px solid ${C.line}; }
      .dsh-persona-tag-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(128px,100%),1fr)); gap:6px; }
      .dsh-persona-tag-card { display:flex; align-items:stretch; border:1px solid ${C.line}; background:${C.card}; border-radius:8px; }
      .np-panel .dsh-persona-tag-card button { background:none; color:${C.ink}; font-size:12px; border:0; padding:3px 6px; border-radius:7px; }
      .np-panel .dsh-persona-tag-card button:first-child { flex:1; justify-content:flex-start; }
      .np-panel .dsh-persona-tag-card button.dsh-persona-tag-detail { color:${C.muted}; }
      .dsh-persona-tag-card[data-on="1"] { background:${C.accentSoft}; border-color:${C.accent}; }
      .dsh-persona-tag-check { width:15px; height:15px; border-radius:4px; border:1px solid ${C.line2}; display:grid; place-items:center; flex:none; color:white; }
      .dsh-persona-tag-card[data-on="1"] .dsh-persona-tag-check { background:${C.accent}; border-color:${C.accent}; }
      .dsh-persona-tag-section { border:1px solid ${C.line}; background:${C.card}; border-radius:12px; padding:10px; margin-bottom:10px; }
      .dsh-persona-tag-section-head { display:flex; align-items:center; gap:7px; margin-bottom:8px; }
      .dsh-persona-tag-section-mark { width:24px; height:24px; border-radius:7px; display:grid; place-items:center; font-weight:700; color:white; flex:none; }
      .dsh-persona-tag-section-title { flex:1; font-size:13px; font-weight:600; }
      .dsh-persona-tag-section-count { color:${C.muted}; font-weight:400; font-size:11px; margin-left:6px; }
      @container (max-width:330px) {
        .np-toolbar { padding:8px 8px 4px; gap:4px; }
        .np-toolbar > svg { display:none; }
        .np-panel .np-toolbar button { padding-inline:6px !important; }
        .np-panel .np-actions { gap:4px !important; }
        .np-panel .np-actions button { padding-inline:5px !important; }
      }
    `;

    // DSH Client Remote returns `{ ok: true, value }` on success and
    // `{ ok: false, error }` on failure (api-gateway `invoke()`). Older hosts
    // returned the business value directly, so accept both shapes. Only an
    // envelope with `ok` is unwrapped; a business object such as
    // `{ ok: true, removedFromCards: 0 }` is returned unchanged.
    function unwrap(value) {
      if (value && typeof value === "object" && Object.prototype.hasOwnProperty.call(value, "ok")) {
        if (value.ok === false) {
          const reason = value.error && typeof value.error === "object" ? value.error.message : value.error;
          throw new Error(reason || value.message || "调用失败");
        }
        if (value.ok === true && Object.prototype.hasOwnProperty.call(value, "value")) return value.value;
      }
      return value;
    }

    function toBase64(bytes) {
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      return btoa(binary);
    }

    function readFile(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(reader.error || new Error("读文件失败"));
        reader.readAsDataURL(file);
      });
    }

    function Panel(props) {
      return h(SessionPanel, { ...props, key: props.sessionId });
    }

    function SessionPanel({ sessionId, remote }) {
      // Give each visit its own component, even on a fast A -> B -> A switch.
      // Late responses then target an unmounted tree. Only drafts are restored.
      const drafts = React.useRef(new Map());
      const [visit, setVisit] = React.useState({ id: null, seq: 0, tab: "people" });
      const switchTo = (id, tab, previous, draft) => {
        if (previous) drafts.current.set(previous, draft);
        setVisit(current => current === visit ? { id, tab, seq: current.seq + 1 } : current);
      };
      return h(ProjectPanel, {
        key: visit.seq, sessionId, remote, visit, switchTo,
        draft: drafts.current.get(visit.id) || {},
      });
    }

    function ProjectPanel({ sessionId, remote, visit, switchTo, draft }) {
      const [phase, setPhase] = React.useState("loading");
      const [error, setError] = React.useState("");
      const [notice, setNotice] = React.useState("");
      const [busy, setBusy] = React.useState(false);
      const running = React.useRef(false);
      const bodyRef = React.useRef(null);
      const textRef = React.useRef(null);
      const tagOpener = React.useRef(null);
      const [newProject, setNewProject] = React.useState(false);
      const [title, setTitle] = React.useState("");
      const [peopleQuery, setPeopleQuery] = React.useState("");
      const [editing, setEditing] = React.useState(draft.editing ?? !!draft.selectedCardId);
      const [learnSection, setLearnSection] = React.useState(draft.learnSection ?? "import");
      // A timer may fire before React commits a slower result or a tab change.
      const [destination, setDestination] = React.useState(null);
      const reveal = selector => setDestination({ selector });
      React.useEffect(() => {
        if (!destination) return;
        const target = bodyRef.current?.querySelector(destination.selector);
        if (!target) return;
        if (!target.hasAttribute("data-tag-detail") && !target.hasAttribute("data-card-name")) target.scrollIntoView({ block: "start" });
        target.focus({ preventScroll: true });
        if (target.hasAttribute("data-card-name")) target.select();
      }, [destination]);
      const [data, setData] = React.useState(null);
      const [allTags, setAllTags] = React.useState([]);
      const [tagsDegraded, setTagsDegraded] = React.useState(false);
      const [projectId, setProjectId] = React.useState(visit.id ?? "");
      const [cards, setCards] = React.useState([]);
      const [constraints, setConstraints] = React.useState([]);
      const [craft, setCraft] = React.useState([]);
      const [works, setWorks] = React.useState([]);
      const [tab, setTab] = React.useState(visit.tab);
      const [selectedCardId, setSelectedCardId] = React.useState(draft.selectedCardId ?? "");
      const edits = React.useRef(draft.edits ?? new Map());
      const selectedRef = React.useRef(selectedCardId);
      const [cardDraft, displayCard] = React.useState(edits.current.get(selectedCardId) ?? null);
      const [tagQuery, setTagQuery] = React.useState(draft.tagQuery ?? "");
      const [tagDim, setTagDim] = React.useState(draft.tagDim ?? "");
      const [tagDetail, setTagDetail] = React.useState(null);
      const [selectedTags, setSelectedTags] = React.useState(draft.selectedTags ?? []);
      const [cardTagQuery, setCardTagQuery] = React.useState("");
      const [showCustomTag, setShowCustomTag] = React.useState(draft.showCustomTag ?? false);
      const [customTagForm, updateTagForm] = React.useState(draft.customTagForm ?? { id: "", scope: "", label: "", dimension: "flaw", summary: "", markers: "", craft: "", pitfalls: "" });
      const [manualText, setManualText] = React.useState(draft.manualText ?? "");
      const [manualUrl, setManualUrl] = React.useState(draft.manualUrl ?? "");
      const [captureUrls, setCaptureUrls] = React.useState(draft.captureUrls ?? "");
      const [captures, setCaptures] = React.useState([]);
      const [browserEngine, setBrowserEngine] = React.useState(draft.browserEngine ?? "bing");
      const [browserSession, setBrowserSession] = React.useState(null);
      const [searchQuery, setSearchQuery] = React.useState(draft.searchQuery ?? "");
      const [searchResults, setSearchResults] = React.useState([]);
      const [searchId, setSearchId] = React.useState("");
      const [importTitle, setImportTitle] = React.useState(draft.importTitle ?? "");
      const [importText, setImportText] = React.useState(draft.importText ?? "");
      const [importPath, setImportPath] = React.useState(draft.importPath ?? "");
      const [importKind, setImportKind] = React.useState(draft.importKind ?? "reference");
      const [folderPlan, setFolderPlan] = React.useState(null);
      const [job, setJob] = React.useState(draft.job ?? null);
      const [brief, setBrief] = React.useState(null);
      const [constraintDraft, updateConstraintDraft] = React.useState(draft.constraintDraft ?? { scope: "book", kind: "taboo", strength: "hard", statement: "", targetId: "" });
      const [checkText, setCheckText] = React.useState(draft.checkText ?? "");
      const [checkChapter, setCheckChapter] = React.useState(draft.checkChapter ?? "");
      const [cast, setCast] = React.useState(draft.cast ?? []);
      const [checkResult, setCheckResult] = React.useState(null);
      const [chapterMode, setChapterMode] = React.useState("ooc");
      const [batch, setBatch] = React.useState(null);
      const [hitIndex, setHitIndex] = React.useState(0);
      const [changeIndex, setChangeIndex] = React.useState(0);
      const [speaker, setSpeaker] = React.useState(null);
      const [savingChange, setSavingChange] = React.useState(false);
      const [conflicts, setConflicts] = React.useState(null);
      const [snapshot, setSnapshot] = React.useState(null);
      const [settings, setSettings] = React.useState(null);
      const [bgId, setBgId] = React.useState(() => {
        try { return localStorage.getItem("dsh-novel-persona-bg") || "auto"; } catch { return "auto"; }
      });
      const projectIdRef = React.useRef("");
      const loadSeqRef = React.useRef(0);
      const contextSeq = React.useRef(0);
      const invalidate = () => {
        contextSeq.current += 1;
        setNotice("");
        setBrief(null); setCheckResult(null); setConflicts(null); setSnapshot(null);
        setBatch(null); setSpeaker(null); setHitIndex(0); setChangeIndex(0);
      };
      const constraintRef = React.useRef(constraintDraft);
      const setConstraintDraft = next => {
        constraintRef.current = next;
        invalidate();
        updateConstraintDraft(next);
      };
      const setCustomTagForm = next => { invalidate(); updateTagForm(next); };
      const setCardDraft = next => {
        edits.current.set(next.personaId, next);
        displayCard(next);
        invalidate();
      };
      const [craftLimit, setCraftLimit] = React.useState(12);
      const cardOpSeqRef = React.useRef(0);
      const theme = BG_THEMES.find((item) => item.id === bgId) || BG_THEMES[0];

      React.useEffect(() => {
        try { localStorage.setItem("dsh-novel-persona-bg", bgId); } catch { /* ignore */ }
      }, [bgId]);

      const flash = (message) => {
        setNotice(message);
        setTimeout(() => setNotice(previous => previous === message ? "" : previous), 2600);
      };

      const run = async (fn, success = "") => {
        if (running.current) return;
        running.current = true;
        setBusy(true);
        setError("");
        setNotice("");
        try {
          const value = await fn();
          if (success) flash(success);
          return value;
        } catch (e) {
          setError(String(e?.message ?? e));
          return null;
        } finally {
          running.current = false;
          setBusy(false);
        }
      };

      const loadProject = async (pid, seq = ++loadSeqRef.current) => {
        invalidate();
        if (!pid) {
          setCards([]); setConstraints([]); setCraft([]);
          return;
        }
        const [cardsValue, constraintsValue, craftValue] = await Promise.all([
          remote.listCards(sessionId, { projectId: pid }),
          remote.listConstraints(sessionId, { projectId: pid }),
          remote.listCraft(sessionId, { projectId: pid }),
        ]);
        if (seq !== loadSeqRef.current || projectIdRef.current !== pid) return;
        const fresh = unwrap(cardsValue).cards || [];
        const id = selectedRef.current;
        displayCard(edits.current.get(id) || fresh.find(card => card.personaId === id) || null);
        setCards(fresh);
        setCast(ids => ids.filter(key => fresh.some(card => card.personaId === key)));
        setConstraints(unwrap(constraintsValue).constraints || []);
        setCraft(unwrap(craftValue).craft || []);
      };

      const refreshTags = async (pid = projectId) => {
        invalidate();
        try {
          const tagsValue = unwrap(await remote.listTags(sessionId, { projectId: pid }));
          const tags = Array.isArray(tagsValue?.tags) ? tagsValue.tags : [];
          if (tags.length) {
            setAllTags(tags);
            const ids = new Set(tags.map(tag => tag.id));
            setSelectedTags(prev => prev.filter(id => ids.has(id)));
            setTagDetail(previous => previous ? tags.find(t => t.id === previous.id) || null : null);
            setTagsDegraded(false);
            return tags;
          }
          setAllTags(FALLBACK_TAGS);
          setTagsDegraded(true);
          setError("宿主标签服务返回为空；已显示 304 个内置标签兜底。请点「重新加载标签」，或重载插件后再试。");
          return FALLBACK_TAGS;
        } catch (error) {
          setAllTags(FALLBACK_TAGS);
          setTagsDegraded(true);
          setError(`标签读取失败：${error?.message ?? error}；已显示 304 个内置标签兜底。`);
          return FALLBACK_TAGS;
        }
      };

      const refresh = async () => {
        const seq = ++loadSeqRef.current;
        cardOpSeqRef.current += 1;
        setPhase("loading");
        if (!remote) { setError("未连接到人设服务，请在 DSH 中重载插件。"); setPhase("error"); return; }
        setError("");
        try {
          const status = unwrap(typeof remote.panelSummary === "function"
            ? await remote.panelSummary(sessionId, { projectId: projectId || (visit.id === null ? undefined : "") })
            : await remote.status(sessionId));
          if (seq !== loadSeqRef.current) return;
          setData(status);
          setWorks(status.works || []);
          setSettings(status.settings || null);
          const nextPid = projectId || (visit.id === null ? status.project?.projectId : "") || "";
          if (nextPid && !status.projects?.some(p => p.projectId === nextPid)) {
            switchTo("", tab, null, null);
            return;
          }
          projectIdRef.current = nextPid;
          setProjectId(nextPid);
          await loadProject(nextPid, seq);
          if (seq !== loadSeqRef.current) return;
          await refreshTags(nextPid);
          if (seq !== loadSeqRef.current) return;
          setPhase("ready");
        } catch (error) {
          if (seq !== loadSeqRef.current) return;
          setError(String(error?.message ?? error));
          setPhase("error");
        }
      };

      React.useEffect(() => { void refresh(); }, []);

      React.useEffect(() => {
        if (phase !== "ready" || !job?.jobId || ["succeeded", "failed", "canceled"].includes(job.status)) return undefined;
        let alive = true;
        let polling = false;
        const timer = setInterval(async () => {
          if (polling) return;
          polling = true;
          try {
            const value = unwrap(await remote.jobStatus(sessionId, { jobId: job.jobId }));
            if (!alive) return;
            if (value.job?.status === "succeeded") {
              const pid = projectId;
              await loadProject(pid, loadSeqRef.current);
              if (value.job.kind === "import-folder") {
                const list = unwrap(await remote.listWorks(sessionId, { projectId: pid }));
                if (alive && projectIdRef.current === pid) setWorks(list.works || []);
              }
              if (value.job?.kind === "browser-capture") {
                const captured = unwrap(await remote.listCaptures(sessionId, { projectId: pid }));
                if (alive && projectIdRef.current === pid) setCaptures(captured.captures || []);
              }
              if (!alive) return;
            }
            setJob(value.job);
            if (value.job?.status === "succeeded") flash("任务完成");
          } catch (e) {
            if (alive) setError(String(e?.message ?? e));
          } finally {
            polling = false;
          }
        }, 1000);
        return () => { alive = false; clearInterval(timer); };
      }, [job?.jobId, job?.status, projectId, phase]);

      if (phase === "loading") return h("div", { style: S.root }, "加载人设…");
      if (phase === "error") return h("div", { style: S.root }, h("div", { style: S.card }, error || "加载失败"), remote ? h("button", { style: S.primary, onClick: refresh }, "重试") : null);

      const currentCard = cards.find((card) => card.personaId === selectedCardId) || null;
      const filteredTags = allTags.filter((tag) => {
        if (tagDim && tag.dimension !== tagDim) return false;
        const q = tagQuery.trim().toLowerCase();
        if (!q) return true;
        return [tag.label, tag.summary, ...(tag.aliases || [])].join(" ").toLowerCase().includes(q);
      });
      const groupedTags = DIMENSIONS.filter(([id]) => id).map(([id, label]) => ({
        id,
        label,
        tags: filteredTags.filter((tag) => tag.dimension === id),
      })).filter((group) => group.tags.length);
      const customTagCount = allTags.filter((tag) => tag.source === "custom").length;

      const selectCard = (card, created = false) => {
        setEditing(true);
        setCardTagQuery("");
        if (created) reveal("[data-card-name]");
        cardOpSeqRef.current += 1;
        selectedRef.current = card.personaId;
        setSelectedCardId(card.personaId);
        displayCard(edits.current.get(card.personaId) || card);
      };

      const openTagDetail = (tag, opener) => {
        tagOpener.current = opener;
        setShowCustomTag(false);
        setTagDetail(tag);
        if (bodyRef.current) bodyRef.current.scrollTop = 0;
        reveal("[data-tag-detail]");
      };
      const closeTagDetail = () => {
        setTagDetail(null);
        setTimeout(() => {
          const opener = tagOpener.current;
          if (opener?.isConnected) {
            opener.scrollIntoView({ block: "center" });
            opener.focus({ preventScroll: true });
          }
        }, 0);
      };

      const createCard = () => run(async () => {
        if (!projectId) throw new Error("先新建/选择项目。");
        const pid = projectId;
        const op = ++cardOpSeqRef.current;
        const value = unwrap(await remote.saveCard(sessionId, {
          projectId: pid,
          card: { name: "新人物", role: cards.some(c => c.role === "protagonist") ? "supporting" : "protagonist", status: "draft" },
        }));
        if (op !== cardOpSeqRef.current || projectIdRef.current !== pid) return value;
        await loadProject(pid);
        if (op !== cardOpSeqRef.current || projectIdRef.current !== pid) return value;
        selectCard(value.card, true);
        return value;
      }, "已新建人物卡");

      const saveCard = (unlock = false) => run(async () => {
        if (!cardDraft) return null;
        if (cardDraft.projectId && cardDraft.projectId !== projectId) {
          throw new Error("当前草稿属于另一个项目；请先重新打开本项目的人物卡。");
        }
        if (cardDraft.personaId && cardDraft.revision == null) {
          throw new Error("当前人物卡没有编辑基线；请重新点选人物卡后再保存。");
        }
        const pid = projectId;
        const { _tabooText, _unknownText, _aliases, ...card } = cardDraft;
        if (!unlock && !card.name?.trim()) throw new Error("先填写人物姓名。");
        if (!unlock && card.relations?.some(row => !row.targetName?.trim())) throw new Error("请填写关系中的对方名字，或移除空白关系。");
        const splitWords = raw => raw.split(/[,，、\n]/).map(v => v.trim()).filter(Boolean);
        if (_aliases !== undefined) {
          card.aliases = splitWords(_aliases);
          if (!unlock && card.aliases.length > 30) throw new Error("每个人物最多 30 个别名。");
        }
        if (_tabooText !== undefined) card.speech = { ...card.speech, tabooWords: splitWords(_tabooText) };
        if (_unknownText !== undefined) card.knowledge = { ...card.knowledge, doesNotKnow: splitWords(_unknownText) };
        const id = card.personaId;
        invalidate();
        const value = unwrap(await remote.saveCard(sessionId, {
          projectId: pid,
          card: unlock ? { personaId: id, status: "confirmed" } : card,
          unlock,
          expectedRevision: card.revision,
        }));
        const pending = edits.current.get(id);
        if (pending && (pending !== cardDraft || unlock)) {
          edits.current.set(id, { ...pending, revision: value.card.revision, updatedAt: value.card.updatedAt,
            ...(unlock ? { status: "confirmed" } : {}) });
        } else {
          edits.current.delete(id);
        }
        if (selectedRef.current === id) displayCard(edits.current.get(id) || value.card);
        setCards(rows => rows.map(row => row.personaId === id ? value.card : row));
        await loadProject(pid);
        flash(edits.current.has(id) ? "仍有未保存的输入，请再次保存" : unlock ? "人物卡已解锁" : "人物卡已保存");
        return value;
      });

      const discardCard = () => {
        if (!window.confirm("放弃这个人物的未保存输入并重读最新版本？")) return;
        edits.current.delete(selectedCardId);
        void refresh();
      };

      const deleteCard = () => {
        if (!currentCard) return;
        const affected = constraints.filter(item => item.targetId === selectedCardId);
        if (!window.confirm(`删除「${currentCard.name}」及未保存输入？${affected.length} 条关联约束将失去目标。\n${affected.map(item => item.statement).join("\n")}`)) return;
        run(async () => {
          const pid = projectId;
          unwrap(await remote.deleteCard(sessionId, { projectId: pid, personaId: currentCard.personaId, expectedRevision: cardDraft.revision }));
          edits.current.delete(currentCard.personaId);
          if (selectedRef.current === currentCard.personaId) {
            setEditing(false);
            selectedRef.current = "";
            setSelectedCardId(""); displayCard(null);
          }
          await loadProject(pid);
        }, "已删除");
      };

      const toggleCardTag = (tagId) => {
        if (!cardDraft || currentCard?.status === "locked") return;
        const tags = new Set(cardDraft.tags || []);
        const intensity = { ...(cardDraft.tagIntensity || {}) };
        if (tags.has(tagId)) {
          tags.delete(tagId);
          delete intensity[tagId];
        } else {
          if (tags.size >= 60) { setError("每张人物卡最多 60 个标签，请先移除一个。"); return; }
          tags.add(tagId);
          intensity[tagId] = intensity[tagId] || 3;
        }
        setCardDraft({ ...cardDraft, tags: [...tags], tagIntensity: intensity });
      };

      const setCardTagIntensity = (tagId, value) => {
        if (!cardDraft) return;
        setCardDraft({
          ...cardDraft,
          tagIntensity: { ...(cardDraft.tagIntensity || {}), [tagId]: Math.min(5, Math.max(1, Number(value) || 3)) },
        });
      };

      const tagScope = customTagForm.scope || (projectId ? "project" : "global");
      const globalScopeLabel = `全局（共 ${data?.projects?.length || 0} 本书）`;
      const confirmGlobal = async (tag, action) => {
        let range = globalScopeLabel;
        if (tag.id && typeof remote.getTag === "function") {
          const { usage } = unwrap(await remote.getTag(sessionId, { tagId: tag.id, includeUsage: true }));
          if (usage) range = `全局，共 ${usage.total} 本书，其中 ${usage.books} 本的 ${usage.cards} 张人物卡正在使用`;
        }
        return window.confirm(`${action}「${tag.label}」？\n作用范围为${range}。`);
      };

      const saveCustomTag = () => run(async () => {
        const label = customTagForm.label.trim();
        if (!label) throw new Error("自定义标签需要一个名字。");
        const split = (value) => String(value || "").split(/[\n,，]/).map((item) => item.trim()).filter(Boolean);
        if (tagScope === "global" && !await confirmGlobal(customTagForm, "保存全局标签")) return;
        const value = unwrap(await remote.saveTag(sessionId, {
          ...(customTagForm.id ? { id: customTagForm.id, expectedVersion: customTagForm.version } : {}),
          projectId: tagScope === "project" ? projectId : "",
          scope: tagScope,
          label,
          dimension: customTagForm.dimension,
          summary: customTagForm.summary.trim(),
          markers: split(customTagForm.markers),
          craft: split(customTagForm.craft),
          pitfalls: split(customTagForm.pitfalls),
        }));
        if (projectIdRef.current !== projectId) return value;
        await refreshTags();
        openTagDetail(value.tag);
        setCustomTagForm({ id: "", scope: "", label: "", dimension: customTagForm.dimension, summary: "", markers: "", craft: "", pitfalls: "" });
        flash("自定义标签已保存");
        setShowCustomTag(false);
        return value;
      });

      const deleteCustomTag = (tag) => {
        if (!tag) return;
        run(async () => {
          if (tag.scope === "project" ? !window.confirm(`删除本书标签「${tag.label}」并移除本书人物卡的引用？`)
            : !await confirmGlobal(tag, "删除全局标签并移除所有人物卡引用")) return;
          const pid = projectId;
          invalidate();
          unwrap(await remote.deleteTag(sessionId, { tagId: tag.id, expectedVersion: tag.version || 1,
            projectId: tag.scope === "project" ? pid : "", scope: tag.scope === "project" ? "project" : "global" }));
          if (projectIdRef.current !== pid) return;
          for (const [id, edit] of edits.current) {
            if (!edit.tags?.includes(tag.id)) continue;
            const tagIntensity = { ...edit.tagIntensity };
            delete tagIntensity[tag.id];
            edits.current.set(id, { ...edit, tags: edit.tags.filter(t => t !== tag.id), tagIntensity });
          }
          await refreshTags();
          await loadProject(pid);
          if (projectIdRef.current !== pid) return;
          if (tagDetail?.id === tag.id) setTagDetail(null);
          setSelectedTags((prev) => prev.filter((id) => id !== tag.id));
          if (customTagForm.id === tag.id) {
            setShowCustomTag(false);
            setCustomTagForm({ id: "", scope: "", label: "", dimension: "flaw", summary: "", markers: "", craft: "", pitfalls: "" });
          }
          flash("自定义标签已删除");
        });
      };

      const browserQuery = () => [
        ...selectedTags.map((id) => allTags.find((tag) => tag.id === id)?.label || ""),
        searchQuery.trim(),
      ].filter(Boolean).join(" ");

      const openBrowserSearch = (engine) => {
        if (!settings?.allowWebSearch) { setError("联网检索已关闭。"); return; }
        const [, name, base] = engine;
        const query = browserQuery();
        if (!query) { setError("先勾选标签或输入检索词。"); return; }
        const url = `${base}${encodeURIComponent(query)}`;
        try {
          window.open(url, "_blank", "noopener,noreferrer");
          flash(`已在浏览器打开${name}搜索：${query}`);
        } catch (e) {
          setError(`打开浏览器失败：${e?.message ?? e}；可直接复制：${url}`);
        }
      };

      const doManualSearch = () => run(async () => {
        if (!projectId) throw new Error("先选择项目。");
        if (!manualText.trim()) throw new Error("先把浏览器里的结果粘进来（标题 | URL | 摘要）。");
        const value = unwrap(await remote.addManualSearch(sessionId, {
          projectId,
          tags: selectedTags,
          query: browserQuery(),
          text: manualText,
        }));
        setSearchId(value.search.searchId);
        setSearchResults(value.search.sources || []);
        setManualText(prev => prev === manualText ? "" : prev);
        setLearnSection("search");
        setTab("learn");
        reveal("[data-sources]");
        return value;
      }, "已回填浏览器来源；可浅学");

      const doFetchUrl = () => run(async () => {
        if (!manualUrl.trim()) throw new Error("先填一个公开网页 URL。");
        const page = unwrap(await remote.fetchUrl(sessionId, { url: manualUrl.trim() }));
        setManualText((prev) => `${prev ? `${prev}\n` : ""}${page.title} | ${page.url} | ${page.snippet}`);
        setManualUrl(prev => prev === manualUrl ? "" : prev);
        return page;
      }, "已读取此页；再点「回填来源」");

      const doBrowserLogin = () => run(async () => {
        const value = unwrap(await remote.browserLogin(sessionId, { url: manualUrl.trim() || "https://www.qidian.com" }));
        setBrowserSession(value);
        return value;
      }, "登录浏览器已打开；请在弹出的窗口里登录，登录后可直接抓取");

      const doBrowserStatus = () => run(async () => {
        const value = unwrap(await remote.browserStatus(sessionId));
        setBrowserSession(value.session);
        return value;
      });

      const doBrowserCapture = () => run(async () => {
        if (!manualUrl.trim()) throw new Error("先填要抓取的 URL。");
        const page = unwrap(await remote.browserCapture(sessionId, { url: manualUrl.trim(), waitMs: 1800 }));
        if (page.needsLogin) throw new Error("页面要求登录/验证码：请先用「登录窗口」登录或手动处理验证码，再抓取；本次未写入来源。");
        setManualText((prev) => `${prev ? `${prev}\n` : ""}${page.title} | ${page.url} | ${page.snippet}`);
        setManualUrl(prev => prev === manualUrl ? "" : prev);
        setLearnSection("search");
        reveal("[data-manual]");
        return page;
      }, "已抓取此页；再点「回填来源」");

      const doBrowserSearch = () => run(async () => {
        const query = searchQuery.trim() || browserQuery();
        if (!query) throw new Error("先输入检索词或勾选标签。");
        const pid = projectId;
        const value = unwrap(await remote.browserSearch(sessionId, {
          projectId: pid,
          tags: selectedTags,
          engine: browserEngine,
          query,
          waitMs: 2200,
        }));
        if (projectIdRef.current !== pid) return value;
        if (value.page?.needsLogin || value.needsLogin) {
          throw new Error("搜索页要求登录/验证码：请先用「登录窗口」登录或手动处理验证码；本次未写入来源。");
        }
        if (value.search) {
          setSearchId(value.search.searchId);
          setSearchResults(value.search.sources || []);
        } else {
          setSearchId("");
          setSearchResults(value.sources || []);
        }
        setBrowserSession(value.page?.session || browserSession);
        setLearnSection("search");
        reveal("[data-sources]");
        return value;
      }, "浏览器搜索页已抓取；来源已填入下方");

      const doBrowserStop = () => run(async () => {
        unwrap(await remote.browserStop(sessionId));
        setBrowserSession(null);
      }, "登录浏览器已关闭");

      const loadCaptures = () => run(async () => {
        if (!projectId) throw new Error("先选择项目。");
        const pid = projectId;
        const value = unwrap(await remote.listCaptures(sessionId, { projectId: pid }));
        if (projectIdRef.current !== pid) return value;
        setCaptures(value.captures || []);
        return value;
      });

      const doCaptureBatch = () => run(async () => {
        if (!projectId) throw new Error("先选择项目。");
        const urls = captureUrls.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
        if (!urls.length) throw new Error("每行填一个要抓取的页面 URL。");
        if (urls.length > 20) throw new Error("一次最多抓取 20 页。");
        const pid = projectId;
        const value = unwrap(await remote.browserCaptureBatch(sessionId, { projectId: pid, urls, intervalMs: 2000 }));
        if (projectIdRef.current !== pid) return value;
        setJob(value);
        setCaptures([]);
        return value;
      }, "批量抓取已排队；逐页入库，可取消");

      const cancelJob = () => run(async () => {
        if (!job?.jobId) return null;
        const value = unwrap(await remote.cancelJob(sessionId, { jobId: job.jobId }));
        setJob(value.job || value);
        return value;
      }, "已请求取消任务");

      const doSearch = () => run(async () => {
        if (!projectId) throw new Error("先选择项目。");
        if (!selectedTags.length && !searchQuery.trim()) throw new Error("先勾选标签，或输入检索词。");
        const pid = projectId;
        const value = unwrap(await remote.discover(sessionId, {
          projectId: pid,
          tags: selectedTags,
          query: searchQuery.trim(),
          maxResults: 8,
        }));
        if (projectIdRef.current !== pid) return value;
        setSearchId(value.search.searchId);
        setSearchResults(value.search.sources || []);
        setLearnSection("search");
        setTab("learn");
        reveal("[data-sources]");
        return value;
      }, "检索完成；可浅学");
      const createProject = () => run(async () => {
        if (!title.trim()) throw new Error("请填写书名。");
        const value = unwrap(await remote.createProject(sessionId, { title: title.trim() }));
        switchProject(value.project.projectId);
      });

      const switchProject = (id) => {
        if (id === projectId) return;
        switchTo(id, tab, projectId, {
          selectedCardId, editing, edits: edits.current, cast, tagQuery, tagDim, selectedTags, learnSection,
          constraintDraft, checkText, checkChapter, customTagForm, showCustomTag,
          searchQuery, manualText, manualUrl, captureUrls, browserEngine,
          importTitle, importText, importPath, importKind, job,
        });
      };

      const doLearn = () => run(async () => {
        if (!projectId) throw new Error("先选择项目。");
        if (!searchId) throw new Error("先检索一次。");
        if (!selectedTags.length) throw new Error("浅学需要至少一个标签：先到「标签」页勾选。");
        const value = unwrap(await remote.learn(sessionId, { projectId, searchId, tags: selectedTags }));
        setJob({ jobId: value.jobId, status: "queued", progress: 0 });
        setLearnSection("craft");
        return value;
      }, "已开始浅学任务");

      const confirmCraft = (pattern, status) => run(async () => {
        unwrap(await remote.confirmCraft(sessionId, { projectId, patternId: pattern.patternId, status,
          expectedRevision: pattern.revision || 1, asAuthorHint: status === "confirmed" && !pattern.evidence?.length }));
        await loadProject(projectId);
      }, status === "confirmed" ? "已确认" : "已拒绝");

      const importOne = async (method, options) => {
        const send = async retainOnRepeat => unwrap(await remote[method](sessionId, { ...options, retainOnRepeat }));
        let value = await send(false);
        if (value.canRetain && window.confirm(`已存在「${value.work.title}」，尚未留存原文。是否为它补存这次导入的原文？`)) {
          value = await send(true);
        }
        await refresh();
        flash(`${value.deduped ? "已复用" : "已导入"}「${value.work.title}」 · ${value.work.sourceStored ? "已留存原文" : "未留存原文"}`);
        return value;
      };

      const doImportText = () => run(async () => {
        if (!importText.trim()) throw new Error("先粘贴正文或选文件。");
        const value = await importOne("importText", {
          projectId,
          kind: importKind,
          title: importTitle.trim() || "未命名作品",
          text: importText,
        });
        setImportText(v => v === importText ? "" : v); setImportTitle(v => v === importTitle ? "" : v);
        return value;
      });

      const doImportFile = async (file) => {
        if (!file) return;
        await run(async () => {
          const dataUrl = await readFile(file);
          return importOne("importFile", {
            projectId,
            kind: importKind,
            title: importTitle.trim() || file.name.replace(/\.[^.]+$/, ""),
            fileName: file.name,
            dataBase64: String(dataUrl).replace(/^data:[^;]+;base64,/, ""),
          });
        });
      };

      const doImportPath = () => run(async () => {
        if (!importPath.trim()) throw new Error("先填本机路径。");
        const value = await importOne("importPath", {
          projectId, kind: importKind, path: importPath.trim(), title: importTitle.trim(),
        });
        setImportPath(""); setFolderPlan(null);
        return value;
      });

      const doScanFolder = () => run(async () => {
        if (!importPath.trim()) throw new Error("先填文件夹路径。");
        const value = unwrap(await remote.scanFolder(sessionId, { path: importPath.trim(), recursive: true, maxFiles: 200 }));
        setFolderPlan(value);
        return value;
      }, "扫描完成");

      const doStartFolder = () => run(async () => {
        if (!folderPlan) throw new Error("先扫描文件夹。");
        const value = unwrap(await remote.startFolderImport(sessionId, {
          projectId, path: folderPlan.root, planId: folderPlan.planId, kind: importKind, recursive: true, maxFiles: 200,
        }));
        setFolderPlan(null);
        setJob({ jobId: value.jobId, status: "queued", progress: 0 });
        return value;
      }, "已开始批量导入");

      const saveConstraint = () => run(async () => {
        if (!projectId) throw new Error("先选择项目。");
        if (!constraintDraft.statement.trim()) throw new Error("约束内容不能为空。");
        const scoped = constraintDraft.scope !== "book";
        if (scoped && !cards.some(card => card.personaId === constraintDraft.targetId)) {
          throw new Error("请指定本书的目标角色，或选择本书铁律。");
        }
        const { expectedRevision, ...constraint } = constraintDraft;
        if (!scoped) constraint.targetId = "";
        const saved = unwrap(await remote.saveConstraint(sessionId, { projectId, constraint, expectedRevision }));
        // Typing while a request is in flight must never clear the next entry.
        if (constraintRef.current === constraintDraft) {
          setConstraintDraft({ scope: constraint.scope, targetId: constraint.targetId, kind: constraint.kind, strength: constraint.strength, statement: "" });
        } else if (constraint.constraintId && constraintRef.current.constraintId === constraint.constraintId) {
          setConstraintDraft({ ...constraintRef.current, expectedRevision: saved.constraint.revision });
        }
        await loadProject(projectId);
      }, "约束已保存");

      const toggleConstraint = (constraint) => run(async () => {
        const next = constraint.status === "active" ? "paused" : "active";
        unwrap(await remote.saveConstraint(sessionId, {
          projectId,
          constraint: { ...constraint, status: next },
          expectedRevision: constraint.revision,
        }));
        await loadProject(projectId);
      }, constraint.status === "active" ? "已停用" : "已启用");

      const deleteConstraint = (constraint) => {
        if (!window.confirm(`删除约束「${constraint.statement.slice(0, 30)}…」？`)) return;
        run(async () => {
          unwrap(await remote.deleteConstraint(sessionId, { projectId, constraintId: constraint.constraintId, expectedRevision: constraint.revision }));
          await loadProject(projectId);
        }, "约束已删除");
      };

      const loadConflicts = () => run(async () => {
        const seq = contextSeq.current;
        const value = unwrap(await remote.conflicts(sessionId, { projectId }));
        if (seq !== contextSeq.current) return;
        setConflicts(value.conflicts || []);
        reveal("[data-conflicts]");
      });

      const chapterOptions = () => {
        const chapter = checkChapter.trim() ? Number(checkChapter) : undefined;
        if (chapter !== undefined && (!Number.isSafeInteger(chapter) || chapter <= 0)) throw new Error("章节请填正整数，留空表示未知。");
        return { projectId, chapter, cast, includeDraft: cast.length > 0 };
      };

      const runCheck = () => run(async () => {
        if (!projectId) throw new Error("先选择项目。");
        if (!checkText.trim()) throw new Error("先粘贴要检查的草稿。");
        const seq = contextSeq.current;
        setCheckResult(null);
        const value = unwrap(await remote.check(sessionId, { ...chapterOptions(), text: checkText }));
        if (seq !== contextSeq.current) return;
        setHitIndex(Math.max(0, value.violations.findIndex(v => !v.review)));
        setSpeaker(null);
        setCheckResult(value);
        reveal("[data-verdict]");
        flash("写后检查完成，未修改正文");
      });

      function changeLabel(item) {
        if (item.kind === "knowledge") return "新增知情";
        return "对" + item.targetName + "的" + (item.kind === "attitude" ? "态度" : "称呼");
      }

      function nextPending(items, index, pending) {
        const next = items.findIndex((v, i) => i > index && pending(v));
        const any = next >= 0 ? next : items.findIndex(pending);
        return any >= 0 ? any : index;
      }

      const review = (item, status, speakerId) => run(async () => {
        const seq = contextSeq.current;
        const result = unwrap(await remote.reviewHit(sessionId, { ...chapterOptions(), text: checkText,
          hitId: item.hitId, expectedReview: item.review?.id || "", status, speakerId }));
        if (seq !== contextSeq.current) return;
        setSpeaker(null);
        setCheckResult(result);
        if (status !== "pending") setHitIndex(nextPending(result.violations, hitIndex, row => !row.review));
        reveal("[data-verdict]");
        flash(status === "pending" ? "已撤销这处复核" : "已记录 · " + reviewName(status));
      });

      const extract = mode => run(async () => {
        const seq = contextSeq.current;
        const options = { ...chapterOptions(), text: checkText, mode };
        if (!options.chapter) throw new Error("请先填写章号。");
        if (mode === "model") {
          if (checkText.length > 30000) throw new Error("AI 提取每次最多 30000 字，请分段处理。");
          const selected = unwrap(await remote.chapterModel(sessionId, {}));
          if (seq !== contextSeq.current || !window.confirm("将第 " + options.chapter + " 章的 " + checkText.length +
            " 字正文、章号和出场人物的姓名、别名、ID 发给 " + selected.provider + " / " + selected.model +
            "？可能产生模型费用。仅生成候选，替换本次范围上次提取的列表。")) return;
          options.approvedModel = selected;
        }
        const value = unwrap(await remote.extractChanges(sessionId, options));
        if (seq !== contextSeq.current) return;
        setBatch(value);
        setChangeIndex(Math.max(0, value.items.findIndex(r => r.status === "pending")));
        reveal("[data-changes]");
      });

      const decide = (item, action) => run(async () => {
        const seq = contextSeq.current;
        if (action === "accept") {
          if (edits.current.has(item.personaId)) throw new Error("请先保存这张人物卡并重新提取。");
          if (!window.confirm("将第 " + batch.chapter + " 章的变化写入「" + item.name + "」的人物卡？\n" +
            changeLabel(item) + " · " + (item.before || "未记录") + " → " + item.after + "\n同时保存这条原文证据，正文不变。")) return;
        }
        setSavingChange(true);
        try {
          const value = unwrap(await remote.decideChange(sessionId, { ...chapterOptions(), text: checkText,
            action, changeId: item.id, batchId: batch.batchId }));
          if (value.card && projectIdRef.current === projectId) {
            setCards(rows => rows.map(row => row.personaId === item.personaId ? value.card : row));
            if (selectedRef.current === item.personaId && !edits.current.has(item.personaId)) displayCard(value.card);
          }
          if (seq !== contextSeq.current) return;
          if (value.card) invalidate();
          setBatch(value.batch);
          setChangeIndex(action === "restore" ? changeIndex : nextPending(value.batch.items, changeIndex, row => row.status === "pending"));
          reveal("[data-changes]");
          flash(value.card ? "人物卡已更新 · 可重新生成简报" : action === "restore" ? "已恢复候选" : "已忽略，人物卡未改动");
        } finally { setSavingChange(false); }
      });

      const makeBrief = () => run(async () => {
        const seq = contextSeq.current;
        setBrief(null);
        const value = unwrap(await remote.brief(sessionId, { ...chapterOptions(), maxChars: 6000 }));
        if (seq !== contextSeq.current) return;
        setBrief(value);
        reveal("[data-brief]");
        flash("简报已生成");
      });

      const copyBrief = async () => {
        const content = brief?.markdown;
        if (!content) return;
        try {
          await navigator.clipboard.writeText(content);
          flash("简报已复制");
        } catch {
          const block = bodyRef.current?.querySelector("[data-brief] pre");
          if (block) window.getSelection()?.selectAllChildren(block);
          setError("无法自动复制，请手动复制简报。");
        }
      };
      const locateQuote = item => {
        const field = textRef.current;
        if (!field) return;
        field.focus();
        field.setSelectionRange(item.offset, item.offset + (item.length || item.quote.length));
        field.scrollIntoView({ block: "center" });
      };

      const exportSnapshot = () => run(async () => {
        const seq = contextSeq.current;
        setSnapshot(null);
        const preview = typeof remote.previewSnapshot === "function"
          ? unwrap(await remote.previewSnapshot(sessionId, { projectId })) : null;
        if (seq !== contextSeq.current) return;
        if (preview && !window.confirm([`导出已保存的 ${preview.cards} 张人物卡、${preview.constraints} 条规则、${preview.craft} 条写法？`,
          ...preview.warnings].join("\n"))) return;
        const value = unwrap(await remote.exportSnapshot(sessionId, { projectId, expectedSnapshotId: preview?.snapshotId }));
        if (seq !== contextSeq.current) return;
        setSnapshot(value.snapshot);
        reveal("[data-snapshot]");
        flash("快照已导出");
      });

      const saveSettings = (patch) => run(async () => {
        const value = unwrap(await remote.saveSettings(sessionId, patch));
        setSettings(value.settings);
      }, "设置已保存");

      const addSearchTag = (tagId) => {
        setSelectedTags((prev) => prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]);
      };

      function renderPeople() {
        if (editing && cardDraft) return renderCardEditor();
        const q = peopleQuery.trim().toLowerCase();
        const labels = new Map(allTags.map(tag => [tag.id, tag.label]));
        const rank = new Map(ROLES.map(([role], i) => [role, i]));
        const visible = cards.filter(card => {
          const info = edits.current.get(card.personaId) || card;
          return !q || [info.name, card.name, info._aliases, ...(info.aliases || []), roleName(info.role), info.summary,
            ...(info.tags || []).map(id => labels.get(id) || id)].join(" ").toLowerCase().includes(q);
        }).sort((a, b) => (rank.get(a.role) ?? 99) - (rank.get(b.role) ?? 99));
        if (!projectId) return h("div", { className: "np-intro" },
          h("svg", { width: 84, height: 62, viewBox: "0 0 84 62", fill: "none", "aria-hidden": true },
            h("rect", { x: 6, y: 13, width: 53, height: 40, rx: 6, transform: "rotate(-11 32 33)", fill: C.accent, opacity: .24 }),
            h("rect", { x: 17, y: 15, width: 57, height: 41, rx: 7, fill: C.card, stroke: C.accent, strokeWidth: 1.5 }),
            h("circle", { cx: 34, cy: 30, r: 5, fill: C.accent }),
            h("path", { d: "M25 44a9 8 0 0 1 18 0", fill: C.accent }),
            h("path", { d: "M50 31h15m-15 7h11m-11 7h8", stroke: C.accent, strokeLinecap: "round", strokeWidth: 2, opacity: .55 }),
            h("path", { d: "M68 2l3 8 8 3-8 3-3 8-3-8-8-3 8-3z", fill: "#D7993F" })),

          h("h2", { style: { ...S.title, margin: "6px 0" } }, data.projects?.length ? "选择一本书" : "从一本书开始"),
          h("p", { style: { margin: "0 0 8px", color: C.muted } }, data.projects?.length
            ? "在上方选择项目，查看人物和本书的约束。"
            : "记下角色的说话习惯、关系和秘密。写前生成本章简报，写后检查人物有没有说漏嘴。"),
          newProject || !data.projects?.length ? null : h("button", { style: S.primary, onClick: () => setNewProject(true) }, icon("plus"), "新建项目"),
        );
        return h("div", null,
          h("div", { style: { ...S.row, marginBottom: 10 } },
            h("h2", { style: S.title }, "人物册"),
            h("span", { style: S.small }, cards.length + " 人"),
            h("button", { style: { ...S.primary, marginLeft: "auto" }, disabled: busy, onClick: createCard }, icon("plus"), "新建人物"),
          ),
          cards.length ? h("div", { style: { ...S.row, marginBottom: 10 } },
            h("input", { type: "search", style: S.input, placeholder: "搜索姓名、别名、定位或标签", value: peopleQuery,
              onChange: e => setPeopleQuery(e.target.value) }),
            h("div", { style: { ...S.row, flexBasis: "100%" } },
              [["brief", "本章简报"], ["ooc", "检查 OOC"], ["changes", "章末变化"]].map(([mode, label]) =>
                h("button", { key: mode, style: { ...S.ghost, flex: "1 0 auto" }, disabled: busy, onClick: () => {
                  setTab("constraints");
                  setChapterMode(mode === "changes" ? "changes" : "ooc");
                  reveal(mode === "brief" || !checkChapter.trim() ? "[data-range]" : "[data-chapter]");
                } }, label))),
          ) : null,
          h("div", { style: { ...S.card, padding: visible.length ? 0 : 14, overflow: "hidden" } },
            visible.length ? visible.map(original => {
              const card = edits.current.get(original.personaId) || original;
              const tags = (card.tags || []).map(id => labels.get(id) || id);
              const status = edits.current.has(card.personaId) ? "未保存" : STATUS[card.status];
              return h("button", {
                key: card.personaId, type: "button", className: "np-person", onClick: () => selectCard(original),
                title: [card.name, card.summary, ...tags].filter(Boolean).join(" · "),
              },
                h("span", { className: "np-avatar", style: card.role === "protagonist" ? { background: C.accent, color: "var(--dsw-alias-label-on-color,#fff)" } : {} },
                  Array.from(card.name || "未")[0]),
                h("span", { style: { flex: 1 } },
                  h("span", { style: { ...S.row, flexWrap: "nowrap" } },
                    h("strong", { className: "np-cut", style: { fontSize: 14 } }, card.name || "待命名"),
                    h("span", { style: { ...S.small, flexShrink: 0 } }, roleName(card.role)),
                    h("span", { style: { ...S.small, flexShrink: 0, fontSize: 11, marginLeft: "auto",
                      color: status === "未保存" ? C.warn : card.status === "confirmed" ? C.ok : C.muted } }, status),
                  ),
                  card.summary || tags.length ? h("span", { className: "np-cut", style: S.small },
                    card.summary || tags.slice(0, 5).join(" · ")) : null,
                ), icon("next", 14),
              );
            }) : q ? h("button", { style: S.ghost, onClick: () => setPeopleQuery("") }, "未找到人物，清除搜索")
              : h("div", null, h("strong", null, "这本书还没有人物"),
                h("div", { style: S.small }, "点「新建人物」添加第一张卡。先写一句让人记得住的话，再补关系和禁忌。")),
          ),
          (() => {
            const edges = cards.flatMap((card) => (card.relations || []).map((relation) => ({ from: card, relation })))
              .filter(({ relation }) => relation.targetName);
            return edges.length ? h("div", { style: S.card },
              h("div", { style: S.row }, h("strong", null, "关系图"), h("span", { style: S.small }, `${edges.length} 条关系`)),
              h("div", { style: S.small }, "点一行选中发起人；关系在人物卡里编辑。"),
              edges.map(({ from, relation }, index) => h("button", {
                key: `${from.personaId}:${relation.targetName}:${index}`,
                type: "button",
                onClick: () => selectCard(from),
                style: { display: "block", width: "100%", textAlign: "left", border: `1px solid ${C.line}`, background: C.card, color: C.ink, borderRadius: 8, padding: "5px 7px", marginTop: 4, cursor: "pointer", fontFamily: C.sans, fontSize: 11 },
              },
                h("div", null, `${from.name} → ${relation.targetName}`),
                h("div", { style: S.small }, [relation.address ? `称呼「${relation.address}」` : "", relation.attitude, relation.boundary ? `边界：${relation.boundary}` : "", relation.secret ? `未说破：${relation.secret}` : ""].filter(Boolean).join(" · ")),
              )),
            ) : null;
          })(),
        );
      }

      function renderTimeline(draft) {
        const knowledge = draft.knowledge || {};
        const rows = knowledge.timeline || [];
        const replace = timeline => setCardDraft({ ...draft, knowledge: { ...knowledge, timeline } });
        const add = (term = "") => {
          replace([...rows, { term, plannedChapter: term ? knowledge.revealAtChapter : null }]);
          reveal('[data-fact="' + rows.length + '"]');
        };
        const legacy = draft._unknownText?.split(/[,，、\n]/).map(t => t.trim()).filter(Boolean) ?? knowledge.doesNotKnow ?? [];
        const unused = [...new Set(legacy)].filter(t => !rows.some(r => r.term.trim().toLowerCase() === t.toLowerCase()));
        const history = [...(draft.chapterLog || [])].reverse().sort((a,b) => b.chapter - a.chapter);
        return h("section", { "data-timeline": true, style: { ...S.section, marginTop: 12, paddingTop: 10 } },
          h("div", { style: { ...S.row, justifyContent: "space-between" } },
            h("strong", null, "知识时间线"),
            h("button", { style: S.ghost, disabled: rows.length >= 100, onClick: () => add() }, icon("plus", 13), "添加事项")),
          h("div", { style: S.sub }, "同名事项优先使用这里的章号。计划仅提醒，填写人物知情章才算已知。"),
          unused.length ? h("div", { style: S.row }, h("span", { style: S.small }, "单独设定"),
            unused.map(term => h("button", { key: term, style: S.chip(false), disabled: rows.length >= 100, onClick: () => add(term) }, term))) : null,
          rows.map((row, i) => {
            const change = (key, value) => replace(rows.map((r, j) => i === j ? { ...r, [key]: value } : r));
            const label = "事项 " + (i + 1);
            return h("div", { key: i, className: "np-fact" },
              h("div", { style: S.row },
                h("input", { "data-fact": i, "aria-label": label, style: { ...S.input, fontWeight: 600 }, maxLength: 100, placeholder: "如 密信下落",
                  value: row.term, onChange: e => change("term", e.target.value) }),
                h("button", { style: S.danger, "aria-label": "移除" + label, onClick: () => {
                  if (!row.term || window.confirm("从时间线移除「" + row.term + "」？保存人物卡后生效。同名旧事项将恢复默认揭示章。")) {
                    replace(rows.filter((_, j) => j !== i));
                  }
                } }, icon("close", 14))),
              h("div", { className: "np-milestones" }, [["readerChapter", "读者知情"], ["plannedChapter", "计划揭示"], ["knownChapter", "人物知情"]].map(([key, title]) =>
                h("label", { key, style: S.small }, title,
                  h("input", { style: { ...S.input, minWidth: 0 }, inputMode: "numeric", placeholder: "未定", value: row[key] ?? "",
                    onChange: e => change(key, e.target.value) })))),
              h("input", { style: S.input, maxLength: 160, "aria-label": "知情证据 " + (i + 1), placeholder: "原文证据或备注 · 选填", value: row.evidence || "",
                onChange: e => change("evidence", e.target.value) }));
          }),
          history.length ? h("details", { style: { marginTop: 8 } }, h("summary", null, "章末采纳记录 · " + history.length),
            history.map(row => h("div", { key: row.id, style: S.section },
              h("strong", null, "第 " + row.chapter + " 章 · " + changeLabel(row)),
              h("div", null, (row.before || "未记录") + " → " + row.after),
              h("div", { style: S.small }, row.evidence)))) : null);
      }

      function renderCardEditor() {
        const draft = cardDraft;
        const locked = currentCard?.status === "locked";
        const dirty = edits.current.has(draft.personaId);
        return h("div", { style: { ...S.card, paddingBottom: 0 },
          onKeyDown: e => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && !e.nativeEvent?.isComposing) {
              e.preventDefault(); e.stopPropagation();
              if (!busy && currentCard && !locked) void saveCard();
            }
          } },
          h("div", { style: { ...S.row, justifyContent: "space-between", marginBottom: 10 } },
            h("button", { type: "button", style: S.ghost, onClick: () => setEditing(false) }, icon("back"), "人物列表"),
            h("strong", null, locked ? "锁定中" : "编辑人物"),
          ),
          dirty ? h("div", { style: { color: C.warn } }, !currentCard || currentCard.revision !== draft.revision
            ? "磁盘版本已变更或被删除，未保存的输入已保留。请先复制需要保留的内容。" : "有未保存的输入") : null,
          h("fieldset", { disabled: locked, style: { border: 0, margin: 0, padding: 0, minWidth: 0 } },
          h("div", { style: S.row },
            h("input", { "aria-label": "姓名", "data-card-name": true, maxLength: 80, style: { ...S.input, flex: 2 }, value: draft.name, onChange: (e) => setCardDraft({ ...draft, name: e.target.value }) }),
            h("select", { style: { ...S.input, flex: 1 }, "aria-label": "人物定位", value: draft.role, onChange: (e) => setCardDraft({ ...draft, role: e.target.value }) },
              ROLES.map(([id, label]) => h("option", { key: id, value: id }, label))),
            h("select", { style: { ...S.input, flex: 1 }, "aria-label": "人物状态", value: draft.status, onChange: (e) => setCardDraft({ ...draft, status: e.target.value }) },
              Object.entries(STATUS).map(([value, label]) => h("option", { key: value, value }, label))),
          ),
          h("div", { style: S.label }, "别名与称呼"),
          h("input", { style: S.input, placeholder: "例如小遥、林掌柜", value: draft._aliases ?? (draft.aliases || []).join("，"),
            onChange: e => setCardDraft({ ...draft, _aliases: e.target.value }) }),
          h("div", { style: S.label }, "一句话人设"),
          h("textarea", { style: S.area, maxLength: 1200, value: draft.summary || "", onChange: (e) => setCardDraft({ ...draft, summary: e.target.value }), placeholder: "表面温和，实则极护短……" }),
          h("div", { style: S.label }, "标签强度 · 1–5"),
          h("div", null,
            (draft.tags || []).map((id) => {
              const tag = allTags.find((item) => item.id === id);
              return h("span", {
                key: id,
                style: { ...S.chip(true), display: "inline-flex", alignItems: "center", gap: 3, padding: "1px 5px" },
              },
                h("span", null, tag?.label || id),
                h("select", {
                  title: "标签强度 1–5",
                  value: draft.tagIntensity?.[id] || 3,
                  onClick: (event) => event.stopPropagation(),
                  onChange: (event) => setCardTagIntensity(id, event.target.value),
                  style: { border: 0, background: "transparent", color: C.accent, fontSize: 10, fontFamily: C.sans, cursor: "pointer", padding: 0 },
                }, [1, 2, 3, 4, 5].map((level) => h("option", { key: level, value: level }, level))),
                h("button", { type: "button", style: { border: 0, background: "transparent", color: C.accent, cursor: "pointer", fontSize: 11, padding: 0 }, "aria-label": "移除标签" + (tag?.label || id), onClick: () => toggleCardTag(id) }, icon("close", 13)),
              );
            }),
          ),
          h("details", { style: { marginTop: 4 } }, h("summary", { style: { color: C.accent } }, "选择人物标签（" + allTags.length + "）"),
            h("input", { style: { ...S.input, width: "100%", boxSizing: "border-box", marginBottom: 4 }, value: cardTagQuery, onChange: (e) => setCardTagQuery(e.target.value), placeholder: "搜索全部标签…" }),
            h("div", { style: { maxHeight: 140, overflow: "auto" } }, allTags.filter((tag) => {
              const q = cardTagQuery.trim().toLowerCase();
              if (!q) return true;
              return [tag.label, tag.summary, ...(tag.aliases || [])].join(" ").toLowerCase().includes(q);
            }).map((tag) => h("label", { key: tag.id, style: S.checkRow },
              h("input", { type: "checkbox", checked: (draft.tags || []).includes(tag.id), onChange: () => toggleCardTag(tag.id) }),
              h("span", null, tag.label),
              tag.source === "custom" ? h("span", { style: S.small }, "自定义") : null,
            ))),
          ),
          h("div", { style: S.row },
            h("div", { style: { flex: 1 } },
              h("div", { style: S.label }, "说话方式"),
              h("input", { style: S.input, value: draft.speech?.register || "", onChange: (e) => setCardDraft({ ...draft, speech: { ...(draft.speech || {}), register: e.target.value } }), placeholder: "短句、少解释" }),
            ),
            h("div", { style: { flex: 1 } },
              h("div", { style: S.label }, "说话禁忌（逗号分隔）"),
              h("input", { style: S.input, value: draft._tabooText ?? (draft.speech?.tabooWords || []).join("，"), onChange: (e) => setCardDraft({ ...draft, _tabooText: e.target.value }), placeholder: "“哥”" }),
            ),
          ),
          h("div", { style: S.label }, "不知道的事（逗号分隔）"),
          h("input", { style: S.input, value: draft._unknownText ?? (draft.knowledge?.doesNotKnow || []).join("，"), onChange: (e) => setCardDraft({ ...draft, _unknownText: e.target.value }), placeholder: "自己的身世" }),
          h("label", { style: { ...S.row, marginTop: 8 } },
            h("span", { style: S.label }, "默认揭示章"),
            h("input", { style: S.input, inputMode: "numeric", placeholder: "留空表示未定", value: draft.knowledge?.revealAtChapter ?? "",
              onChange: e => setCardDraft({ ...draft, knowledge: { ...draft.knowledge, revealAtChapter: e.target.value } }) }),
          ),
          renderTimeline(draft),
          h("div", { style: S.label }, "关系（称呼 / 态度 / 边界 / 未说破）"),
          h("div", null, (draft.relations || []).map((relation, index) => {
            const update = (patch) => setCardDraft({
              ...draft,
              relations: (draft.relations || []).map((item, i) => i === index ? { ...item, ...patch } : item),
            });
            return h("div", { key: relation.relationId || `${relation.targetName || "relation"}:${index}`, style: { border: `1px solid ${C.line}`, borderRadius: 8, padding: 5, marginTop: 4 } },
              h("div", { style: S.row },
                h("input", { style: { ...S.input, flex: 2 }, value: relation.targetName || "", onChange: (e) => update({ targetName: e.target.value }), placeholder: "对方名字" }),
                h("input", { style: { ...S.input, flex: 1 }, value: relation.address || "", onChange: (e) => update({ address: e.target.value }), placeholder: "称呼" }),
                h("button", { style: { ...S.danger, padding: "3px 7px" }, "aria-label": "移除关系" + (index + 1), onClick: () => setCardDraft({ ...draft, relations: (draft.relations || []).filter((_, i) => i !== index) }) }, icon("close", 14)),
              ),
              h("div", { style: S.row },
                h("input", { style: { ...S.input, flex: 1 }, value: relation.attitude || "", onChange: (e) => update({ attitude: e.target.value }), placeholder: "态度" }),
                h("input", { style: { ...S.input, flex: 1 }, value: relation.boundary || "", onChange: (e) => update({ boundary: e.target.value }), placeholder: "边界" }),
              ),
              h("input", { style: { ...S.input, marginTop: 3 }, value: relation.secret || "", onChange: (e) => update({ secret: e.target.value }), placeholder: "未说破（可空）" }),
            );
          })),
          h("button", { style: { ...S.ghost, marginTop: 4 }, onClick: () => setCardDraft({ ...draft, relations: [...(draft.relations || []), { relationId: `rel_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, targetName: "", address: "", attitude: "", boundary: "", secret: "" }] }) }, icon("plus"), "添加关系"),
          ),
          h("div", { className: "np-actions", style: S.row },
            locked ? h("button", { style: S.primary, disabled: busy, onClick: () => saveCard(true) }, "解锁人物卡")
              : h("button", { style: S.primary, title: "保存人物卡 (Ctrl / ⌘ + S)", disabled: busy || !currentCard, onClick: () => saveCard() }, busy ? "保存中…" : "保存人物卡"),
            dirty ? h("button", { style: S.ghost, disabled: busy, onClick: discardCard }, "放弃修改并重读") : null,
            h("button", { style: S.danger, disabled: busy || locked || !currentCard, onClick: deleteCard }, "删除"),
          ),
        );
      }

      function renderTags() {
        const metaFor = (id) => DIMENSION_META[id] || { mark: "·", color: C.accent, soft: C.accentSoft };
        const dimensionCounts = Object.fromEntries(DIMENSIONS.map(([id]) => [
          id,
          id ? allTags.filter((tag) => tag.dimension === id).length : allTags.length,
        ]));
        const selectedTagObjects = selectedTags.map((id) => allTags.find((tag) => tag.id === id)).filter(Boolean);

        return h("div", null,
          tagsDegraded ? h("div", { style: S.card },
            h("div", { style: { color: C.warn } }, "当前显示的是客户端内置的 304 个标签兜底；自定义标签和标签详情可能缺失。"),
            h("button", { style: { ...S.primary, marginTop: 5 }, disabled: busy, onClick: () => run(async () => { await refreshTags(); }) }, "重新加载标签"),
          ) : null,

          h("div", { className: "np-tag-bar" },
            h("div", { style: S.row },
              h("input", { type: "search", style: S.input, value: tagQuery, "aria-label": "搜索标签", placeholder: "搜索标签或特征",
                onChange: e => { setTagQuery(e.target.value); setTagDetail(null); bodyRef.current.scrollTop = 0; } }),
              h("select", { style: { ...S.input, flex: "0 1 121px" }, "aria-label": "标签维度", value: tagDim,
                onChange: e => { setTagDim(e.target.value); setTagDetail(null); bodyRef.current.scrollTop = 0; } },
                DIMENSIONS.map(([id, label]) => h("option", { key: id, value: id }, label + " (" + dimensionCounts[id] + ")"))),
            ),
            h("div", { style: { ...S.row, marginTop: 7 } },
              h("button", { type: "button", style: S.ghost, "aria-expanded": showCustomTag,
                onClick: () => { setShowCustomTag(!showCustomTag); if (bodyRef.current) bodyRef.current.scrollTop = 0; } },
                showCustomTag ? "收起" : customTagForm.id ? "继续编辑" : "自定义"),
              selectedTags.length ? h("button", { style: S.ghost, onClick: () => setSelectedTags([]) }, "清空 " + selectedTags.length)
                : h("span", { style: S.small }, filteredTags.length + " 个"),
              h("button", { style: { ...S.primary, marginLeft: "auto" }, disabled: busy || !selectedTags.length, onClick: doSearch }, "找同类主角"),
            ),
          ),
          showCustomTag ? h("fieldset", { disabled: busy, className: "dsh-persona-tag-section", style: { marginInline: 0 } },
            h("div", { className: "dsh-persona-tag-section-head" },
              h("span", { className: "dsh-persona-tag-section-mark", style: { background: C.accent } }, icon("plus")),
              h("div", { className: "dsh-persona-tag-section-title" }, customTagForm.id ? "编辑自定义标签" : "新建自定义标签"),
              h("button", { style: { ...S.ghost, padding: "1px 6px", fontSize: 10.5 }, onClick: () => setShowCustomTag(false) }, "收起"),
            ),
            h("div", { style: S.row },
              h("input", { style: { ...S.input, flex: 2 }, value: customTagForm.label, onChange: (e) => setCustomTagForm({ ...customTagForm, label: e.target.value }), placeholder: "标签名，如：嘴硬心软" }),
              h("select", { style: { ...S.input, flex: 1 }, value: customTagForm.dimension, onChange: (e) => setCustomTagForm({ ...customTagForm, dimension: e.target.value }) },
                DIMENSIONS.filter(([id]) => id).map(([id, label]) => h("option", { key: id, value: id }, label))),
            ),
            h("div", { style: S.label }, "一句话定义"),
            h("input", { style: S.input, value: customTagForm.summary, onChange: (e) => setCustomTagForm({ ...customTagForm, summary: e.target.value }), placeholder: "嘴上不饶人，关键时刻下不了手。" }),
            h("div", { style: S.row },
              h("div", { style: { flex: 1 } },
                h("div", { style: S.label }, "行为标记（逗号/换行分隔）"),
                h("textarea", { style: { ...S.area, minHeight: 38 }, value: customTagForm.markers, onChange: (e) => setCustomTagForm({ ...customTagForm, markers: e.target.value }) }),
              ),
              h("div", { style: { flex: 1 } },
                h("div", { style: S.label }, "写法提示（逗号/换行分隔）"),
                h("textarea", { style: { ...S.area, minHeight: 38 }, value: customTagForm.craft, onChange: (e) => setCustomTagForm({ ...customTagForm, craft: e.target.value }) }),
              ),
            ),
            h("div", { style: S.label }, "易崩点（逗号/换行分隔）"),
            h("textarea", { style: { ...S.area, minHeight: 38 }, value: customTagForm.pitfalls, onChange: (e) => setCustomTagForm({ ...customTagForm, pitfalls: e.target.value }) }),
            h("div", { style: { ...S.row, marginTop: 5 } },
              h("button", { style: S.primary, disabled: busy, onClick: saveCustomTag }, tagScope === "global" ? "保存全局标签" : "保存本书标签"),
              h("span", { style: S.small }, tagScope === "global" ? globalScopeLabel : "仅本书"),
            ),
          ) : null,

          tagDetail && !showCustomTag ? h("div", { "data-tag-detail": true, tabIndex: -1, className: "dsh-persona-tag-section" },
            h("div", { className: "dsh-persona-tag-section-head" },
              h("span", { className: "dsh-persona-tag-section-mark", style: { background: metaFor(tagDetail.dimension).color } }, metaFor(tagDetail.dimension).mark),
              h("div", { className: "dsh-persona-tag-section-title" }, `${tagDetail.label} · ${DIMENSION_LABEL[tagDetail.dimension] || tagDetail.dimension}`),
              tagDetail.source === "custom" ? h("span", { style: { ...S.small, color: C.warn } }, `自定义 · ${tagDetail.scope === "project" ? "本书" : "全局"}`) : null,
              h("button", { style: { ...S.ghost, padding: "1px 7px", fontSize: 11 }, onClick: closeTagDetail }, "关闭"),
            ),
            h("div", { style: S.sub }, tagDetail.summary),
            h("div", { style: S.label }, "行为标记"),
            h("div", null, (tagDetail.markers || []).map((item) => h("span", { key: item, style: S.chip(false) }, item))),
            h("div", { style: S.label }, "写法提示"),
            h("ul", { style: { margin: "3px 0 3px 16px", padding: 0 } }, (tagDetail.craft || []).map((item) => h("li", { key: item }, item))),
            h("div", { style: S.label }, "易崩点"),
            h("ul", { style: { margin: "3px 0 3px 16px", padding: 0 } }, (tagDetail.pitfalls || []).map((item) => h("li", { key: item }, item))),
            h("div", { style: { ...S.row, marginTop: 6 } },
              h("button", { style: selectedTags.includes(tagDetail.id) ? S.primary : S.ghost, onClick: () => addSearchTag(tagDetail.id) }, selectedTags.includes(tagDetail.id) ? "已勾选检索" : "勾选为检索标签"),
              cardDraft ? h("button", { style: S.ghost, disabled: !currentCard || currentCard.status === "locked",
                onClick: () => toggleCardTag(tagDetail.id) },
                (cardDraft.tags?.includes(tagDetail.id) ? "从人物移除 · " : "加入人物 · ") + cardDraft.name) : null,
              cardDraft && edits.current.has(selectedCardId) ? h("button", { style: S.ghost,
                onClick: () => { setEditing(true); setTab("people"); } }, "回人物卡保存") : null,
              tagDetail.source === "custom" ? h("button", {
                style: S.ghost,
                onClick: () => {
                  setCustomTagForm({
                    id: tagDetail.id,
                    version: tagDetail.version || 1,
                    scope: tagDetail.scope || "global",
                    label: tagDetail.label,
                    dimension: tagDetail.dimension,
                    summary: tagDetail.summary || "",
                    markers: (tagDetail.markers || []).join("，"),
                    craft: (tagDetail.craft || []).join("，"),
                    pitfalls: (tagDetail.pitfalls || []).join("，"),
                  });
                  setShowCustomTag(true);
                  bodyRef.current.scrollTop = 0;
                },
              }, "编辑") : null,
              tagDetail.source === "custom" ? h("button", { style: S.danger, disabled: busy, onClick: () => deleteCustomTag(tagDetail) }, "删除自定义标签") : null,
            ),
          ) : null,

          selectedTagObjects.length ? h("div", { style: { ...S.row, maxHeight: 100, overflow: "auto", marginBottom: 8 } },
            selectedTagObjects.map(tag => h("button", { key: tag.id, style: S.chip(true), onClick: () => addSearchTag(tag.id),
              "aria-label": "取消检索标签" + tag.label }, tag.label, icon("close", 13))),
          ) : null,
          h("div", { style: { ...S.row, marginBottom: 8 } },
            h("span", { style: { ...S.small, flex: 1 } }, selectedTags.length ? "已选 " + selectedTags.length + " 个检索标签" : "勾选用于检索，详情可加入人物"),
            h("button", { style: S.ghost, disabled: !filteredTags.length,
              onClick: () => setSelectedTags(prev => [...new Set([...prev, ...filteredTags.map(tag => tag.id)])]) }, "全选当前"),
          ),
          groupedTags.map((group) => {
            const meta = metaFor(group.id);
            return h("div", { key: group.id, className: "dsh-persona-tag-section" },
              h("div", { className: "dsh-persona-tag-section-head" },
                h("span", { className: "dsh-persona-tag-section-mark", style: { background: meta.color } }, meta.mark),
                h("div", { className: "dsh-persona-tag-section-title" },
                  group.label,
                  h("span", { className: "dsh-persona-tag-section-count" }, `${group.tags.length} 个`),
                ),
                h("button", {
                  style: { ...S.ghost, padding: "1px 6px", fontSize: 10.5 },
                  onClick: () => setSelectedTags((prev) => [...new Set([...prev, ...group.tags.map((tag) => tag.id)])]),
                }, "全选本组"),
              ),
              h("div", { className: "dsh-persona-tag-grid" },
                group.tags.map((tag) => {
                  const on = selectedTags.includes(tag.id);
                  return h("div", {
                    key: tag.id,
                    className: "dsh-persona-tag-card",
                    "data-on": on ? "1" : "0",
                  },
                    h("button", {
                      type: "button", role: "checkbox", "aria-checked": on, "aria-label": tag.label, title: tag.summary || tag.label,
                      onClick: () => addSearchTag(tag.id),
                    },
                      h("span", { className: "dsh-persona-tag-check" }, on ? icon("check", 12) : null),
                      h("span", { className: "np-cut" }, tag.label),
                      tag.source === "custom" ? h("span", { style: { fontSize: 10, color: C.warn } }, "自") : null,
                    ),
                    h("button", { type: "button", className: "dsh-persona-tag-detail",
                      "aria-label": "查看详情 · " + tag.label, title: "查看标签详情",
                      onClick: event => openTagDetail(tag, event.currentTarget),
                    }, icon("more")),
                  );
                }),
              ),
            );
          }),
          !groupedTags.length ? h("div", { className: "dsh-persona-tag-section" },
            h("div", { style: S.small }, allTags.length ? "没有匹配的标签；可以换关键词，或看全部。" : "标签没有加载出来（当前 0 个）。"),
            h("div", { style: { ...S.row, marginTop: 5 } },
              tagQuery || tagDim ? h("button", { style: S.primary, onClick: () => { setTagQuery(""); setTagDim(""); } }, "看全部标签") : null,
              !allTags.length ? h("button", { style: S.primary, onClick: () => run(async () => { await refreshTags(); }) }, "重新加载标签") : null,
            ),
          ) : null,
          !showCustomTag ? h("div", { style: { textAlign: "center", margin: "8px 0 2px" } },
            h("button", { style: S.ghost, onClick: () => {
              if (customTagForm.id) setCustomTagForm({ id: "", scope: "", label: "", dimension: "flaw", summary: "", markers: "", craft: "", pitfalls: "" });
              setShowCustomTag(true);
              bodyRef.current.scrollTop = 0;
            } }, `＋ 新建自定义标签（已有 ${customTagCount} 个）`),
          ) : null,
        );
      }

      function renderLearn() {
        return h("div", null,
          h("div", { style: { ...S.row, marginBottom: 10 } },
            [["import", "导入"], ["search", "检索"], ["capture", "抓取"], ["craft", "写法"]].map(([key, name]) =>
              h("button", { key, style: { ...S.ghost, flex: 1, ...(learnSection === key ? { color: C.accent, background: C.accentSoft, borderColor: C.accent } : {}) },
                "aria-pressed": learnSection === key, onClick: () => setLearnSection(key) }, name)),
          ),
          h("div", { hidden: learnSection !== "import", style: S.card },
            h("div", { style: S.row },
              h("strong", null, "导入小说/原稿"),
              h("select", { style: { ...S.input, flex: "0 0 120px" }, disabled: busy, value: importKind, onChange: (e) => { setFolderPlan(null); setImportKind(e.target.value); } },
                h("option", { value: "reference" }, "参考库"), h("option", { value: "project" }, "本项目")),
            ),
            h("div", { style: S.label }, "标题"), h("input", { style: S.input, value: importTitle, onChange: (e) => setImportTitle(e.target.value), placeholder: "可空" }),
            h("div", { style: S.label }, "正文（TXT/MD 粘贴）"), h("textarea", { style: S.area, value: importText, onChange: (e) => setImportText(e.target.value), placeholder: "粘贴正文…" }),
            h("div", { style: { ...S.row, marginTop: 5 } },
              h("input", { type: "file", disabled: busy, accept: ".txt,.md,.markdown,.epub,.docx", style: { fontSize: 11 }, onChange: (e) => { const file = e.target.files?.[0]; e.target.value = ""; doImportFile(file); } }),
              h("button", { style: S.primary, disabled: busy, onClick: doImportText }, "粘贴导入"),
            ),
            h("div", { style: S.label }, "本机路径 / 文件夹"),
            h("div", { style: S.row },
              h("input", { style: { ...S.input, flex: 1 }, disabled: busy, value: importPath, onChange: (e) => { setFolderPlan(null); setImportPath(e.target.value); }, placeholder: "D:\\books\\book.epub 或 D:\\books" }),
              h("button", { style: S.ghost, disabled: busy, onClick: doImportPath }, "导入文件"),
              h("button", { style: S.ghost, disabled: busy, onClick: doScanFolder }, "扫描文件夹"),
            ),
            folderPlan ? h("div", { style: { marginTop: 6 } },
              h("div", { style: S.small }, `扫描：${folderPlan.files?.length || 0} 个可导入，${folderPlan.skipped?.length || 0} 个跳过`),
              h("details", null, h("summary", null, "核对文件清单"),
                folderPlan.files.map(file => h("div", { key: file.path, style: S.small }, `${file.relative} · ${file.size} 字节`)),
                folderPlan.skipped.map(file => h("div", { key: file.path, style: S.small }, `${file.path} · ${file.reason}`))),
              h("button", { style: S.primary, disabled: busy || !folderPlan.files.length, onClick: doStartFolder }, "开始批量导入"),
            ) : null,
            ["project", "reference"].map(kind => {
              const rows = works.filter(w => w.kind === kind && (kind === "reference" || w.projectId === projectId));
              return h("details", { key: kind, open: true, style: { marginTop: 6 } },
                h("summary", null, `${kind === "project" ? "本书原稿" : "共享参考库"}（${rows.length}）`),
                rows.map(w => h("div", { key: w.workId, style: S.small }, `· ${w.title}（${w.chapterCount} 章 / ${w.candidateCount ?? w.candidates?.length ?? 0} 候选） · ${w.sourceStored ? "已留存原文" : "未留存原文"}`)));
            }),
            data?.unassignedWorks ? h("div", { style: S.small }, `另有 ${data.unassignedWorks} 份归属待核对的旧稿，未自动分配。`) : null,
          ),
          h("div", { hidden: learnSection !== "search", style: S.card },
            h("strong", null, "检索 / 浏览器"),
            h("div", { style: S.row },
              h("input", { style: { ...S.input, flex: 1 }, value: searchQuery, onChange: (e) => setSearchQuery(e.target.value), placeholder: "检索词（可空）；也可以不选标签直接搜" }),
              h("button", { style: S.primary, disabled: busy || (!selectedTags.length && !searchQuery.trim()), onClick: doSearch }, "宿主检索"),
            ),
            h("div", { style: S.small }, `查询：${browserQuery() || "（空）"}${selectedTags.length ? ` · 已选 ${selectedTags.length} 个标签` : ""}`),
            selectedTags.length ? h("div", { style: { marginTop: 4 } }, selectedTags.map((id) => {
              const tag = allTags.find((item) => item.id === id);
              return h("button", { key: id, style: S.chip(true), onClick: () => addSearchTag(id) }, tag?.label || id, icon("close", 13));
            })) : h("div", { style: S.small }, "不选标签也可以直接输入检索词；浅学前建议勾选标签。"),
            h("div", { style: S.label }, "在浏览器打开搜索"),
            h("div", { style: S.row },
              BROWSER_ENGINES.map((engine) => h("button", { key: engine[0], style: S.ghost, onClick: () => openBrowserSearch(engine) }, engine[1])),
            ),
            h("div", { style: { ...S.row, marginTop: 5 } },
              h("input", { style: { ...S.input, flex: 1 }, value: manualUrl, onChange: (e) => setManualUrl(e.target.value), placeholder: "粘贴一个公开网页 URL，读取标题/摘要" }),
              h("button", { style: S.ghost, disabled: busy, onClick: doFetchUrl }, "读取此页"),
            ),
            h("div", { style: S.label }, "浏览器结果回填（每行：标题 | URL | 摘要）"),
            h("textarea", { style: { ...S.area, minHeight: 64 }, "data-manual": true, value: manualText, onChange: (e) => setManualText(e.target.value), placeholder: "冷静型主角书评 | https://example.com/a | 越危险越安静……" }),
            h("div", { style: { ...S.row, marginTop: 4 } },
              h("button", { style: S.primary, disabled: busy || !manualText.trim(), onClick: doManualSearch }, "回填来源"),
              h("span", { style: S.small }, "读取单页后会自动填入上一行；也可直接从浏览器复制结果。"),
            ),
            searchResults.length ? h("div", { "data-sources": true, tabIndex: -1, style: { marginTop: 6 } },
              h("div", { style: S.small }, `来源 ${searchResults.length} 条`),
              searchResults.map((item) => h("div", { key: item.url, style: { borderTop: `1px solid ${C.line}`, paddingTop: 4, marginTop: 4 } },
                h("a", { href: item.url, target: "_blank", rel: "noreferrer", style: { color: C.accent } }, item.title || item.url),
                h("div", { style: S.small }, (item.snippet || "").slice(0, 140)),
              )),
              h("button", { style: S.primary, disabled: busy || !searchId || !selectedTags.length, onClick: doLearn }, "浅学这些来源（需勾选标签）"),
            ) : null,
          ),
          h("div", { hidden: learnSection !== "capture", style: S.card },
            h("strong", null, "浏览器抓取"),
            h("input", { style: S.input, value: searchQuery, onChange: e => setSearchQuery(e.target.value), placeholder: "搜索关键词，或沿用勾选的标签" }),
            h("div", { style: S.small }, "使用独立配置目录的 Edge/Chrome：登录由你本人完成，插件不保存密码；只抓你点的那一页或一次搜索页，不自动翻页、不绕过验证码/付费墙。"),
            h("div", { style: { ...S.row, marginTop: 4 } },
              h("select", { style: { ...S.input, flex: "0 0 90px" }, value: browserEngine, onChange: (e) => setBrowserEngine(e.target.value) },
                BROWSER_ENGINES.map(([id, name]) => h("option", { key: id, value: id }, name))),
              h("button", { style: S.ghost, disabled: busy, onClick: doBrowserSearch }, "抓取搜索页"),
              h("button", { style: S.ghost, disabled: busy, onClick: doBrowserLogin }, "登录窗口"),
              h("button", { style: S.ghost, disabled: busy, onClick: doBrowserStatus }, "查看会话"),
              h("button", { style: S.ghost, disabled: busy, onClick: doBrowserStop }, "关闭"),
            ),
            h("div", { style: { ...S.row, marginTop: 4 } },
              h("input", { style: { ...S.input, flex: 1 }, value: manualUrl, onChange: (e) => setManualUrl(e.target.value), placeholder: "登录后要抓取的页面 URL（也可以是作品/章节页）" }),
              h("button", { style: S.ghost, disabled: busy, onClick: doBrowserCapture }, "抓取此页"),
            ),
            h("div", { style: S.small }, browserSession ? `浏览器会话：端口 ${browserSession.port} · 配置目录 ${browserSession.profile}` : "浏览器会话：未启动（点「登录窗口」开始）"),
          ),
          h("div", { hidden: learnSection !== "capture", style: S.card },
            h("strong", null, "批量抓取队列（最多 20 页）"),
            h("div", { style: S.small }, "每行一个 URL；顺序抓取、每页间隔 2 秒、抓完立即入库；不自动翻页、不绕过验证码/付费墙。"),
            h("textarea", { style: { ...S.area, minHeight: 72 }, value: captureUrls, onChange: (e) => setCaptureUrls(e.target.value), placeholder: "https://…/chapter-1\nhttps://…/chapter-2" }),
            h("div", { style: { ...S.row, marginTop: 5 } },
              h("button", { style: S.primary, disabled: busy || !projectId || !captureUrls.trim(), onClick: doCaptureBatch }, "开始批量抓取"),
              h("button", { style: S.ghost, disabled: busy || !projectId, onClick: loadCaptures }, `已入库 ${captures.length} 页`),
              h("span", { style: S.small }, "结果在下方任务卡；可取消"),
            ),
            captures.length ? h("div", { style: { marginTop: 6 } },
              captures.slice(0, 8).map((item) => h("div", { key: item.captureId, style: { borderTop: `1px solid ${C.line}`, paddingTop: 4, marginTop: 4 } },
                h("a", { href: item.url, target: "_blank", rel: "noreferrer", style: { color: C.accent } }, item.title || item.url),
                h("div", { style: S.small }, `${item.text?.length || item.textLength || 0} 字 · ${item.capturedAt || ""}`),
              )),
            ) : null,
            job?.kind === "browser-capture" ? h("div", { style: { ...S.small, marginTop: 5 } },
              `任务 ${job.status} · ${job.progress || 0}% ${job.current || ""}`,
              job.result?.failures?.length ? ` · ${job.result.failures.length} 页失败` : "",
            ) : null,
            job?.kind === "browser-capture" && job.result?.failures?.length ? h("div", { style: { marginTop: 4 } },
              job.result.failures.slice(0, 5).map((item, index) => h("div", { key: `${item.url}:${index}`, style: { color: C.warn, fontSize: 10.5 } }, `· ${item.url}：${item.message}`)),
            ) : null,
          ),
          job ? h("div", { "data-job": true, tabIndex: -1, style: S.card },
            h("div", { style: S.row },
              h("strong", null, "任务"),
              h("span", { style: S.chip(job.status === "succeeded") }, ({ queued: "排队中", running: "进行中", succeeded: "已完成", canceled: "已取消", failed: "失败" })[job.status] || job.status),
              ["queued", "running"].includes(job.status) ? h("button", { style: S.ghost, disabled: busy, onClick: cancelJob }, "取消") : null,
            ),
            h("div", { style: S.small }, `进度 ${job.progress || 0}% ${job.current || ""}`),
            job.error ? h("div", { style: { color: C.danger } }, job.error.message) : null,
            job.result?.degraded ? h("div", { style: S.small }, job.result.degraded) : null,
            job.message ? h("div", { style: S.small }, job.message) : null,
            job.result?.summaryOnly ? h("button", { style: S.ghost, onClick: () => run(async () => {
              const value = unwrap(await remote.jobStatus(sessionId, { jobId: job.jobId, includeDetails: true }));
              setJob(previous => previous?.jobId === job.jobId ? value.job : previous);
            }) }, "读取完整明细") : null,
            job.result && !job.result.summaryOnly ? h("details", null, h("summary", null, "查看任务明细"),
              h("pre", { style: S.pre }, JSON.stringify(job.result, null, 2))) : null,
          ) : null,
          learnSection === "craft" && !craft.length ? h("div", { style: S.card }, "还没有候选写法。先在标签页勾选特征，再从检索结果中提取写法。确认后才会进入简报。") : null,
          craft.length ? h("div", { hidden: learnSection !== "craft", style: S.card },
            h("strong", null, `写法候选（${craft.length}）`),
            [...craft].sort((a, b) => Number(b.status === "candidate") - Number(a.status === "candidate"))
              .slice(0, craftLimit).map((pattern) => h("div", { key: pattern.patternId, style: { borderTop: `1px solid ${C.line}`, paddingTop: 5, marginTop: 5 } },
              h("div", { style: S.row }, h("span", { style: S.chip(pattern.status === "confirmed") }, ({ confirmed: "已确认", candidate: "待确认", rejected: "已拒绝" })[pattern.status] || pattern.status), h("span", { style: S.small }, DIMENSION_LABEL[pattern.dimension] || pattern.dimension)),
              h("div", null, `当${pattern.when}时，${pattern.does}`),
              pattern.antiPattern ? h("div", { style: S.small }, `避免：${pattern.antiPattern}`) : null,
              h("div", { style: S.small }, pattern.sourceKind === "author-hint" ? "作者提示 · 无网页证据"
                : pattern.generatedBy === "model" ? "模型提取" : pattern.generatedBy === "template" ? "标签模板" : "生成方式未记录"),
              pattern.evidence?.length ? pattern.evidence.map((entry, i) => h("div", { key: i, style: S.small },
                `「${entry.quote}」 · ${entry.workTitle || entry.locator || "来源"} · ${entry.url || entry.sourceId}`))
                : h("div", { style: { color: C.warn } }, "缺少可核对的摘要，不能作为网页证据。"),
              pattern.reference ? h("div", { style: S.small }, `仅有链接 · ${pattern.reference.title} ${pattern.reference.url}`) : null,
              pattern.status === "candidate" ? h("div", { style: { ...S.row, marginTop: 3 } },
                h("button", { style: S.primary, disabled: busy, onClick: () => confirmCraft(pattern, "confirmed") }, pattern.evidence?.length ? "确认" : "转为作者提示"),
                h("button", { style: S.ghost, disabled: busy, onClick: () => confirmCraft(pattern, "rejected") }, "拒绝"),
              ) : null,
            )),
            craft.length > craftLimit ? h("button", { style: S.ghost, onClick: () => setCraftLimit(n => n + 12) }, "显示更多写法") : null,
          ) : null,
        );
      }

      function reviewName(status) {
        return { revise: "需修改", falsePositive: "误报", exception: "本章例外" }[status] || "待复核";
      }

      function pager(items, index, go, label) {
        return h("div", { style: { ...S.row, marginTop: 8 } },
          h("button", { style: S.ghost, disabled: busy || index < 1, onClick: () => go(index - 1) }, "上一条"),
          h("select", { "aria-label": "跳转条目", style: { ...S.input, minWidth: 48 }, value: index, disabled: busy,
            onChange: e => go(Number(e.target.value)) },
            items.map((v, i) => h("option", { key: i, value: i }, (i + 1) + " / " + items.length + " · " + label(v)))),
          h("button", { style: S.ghost, disabled: busy || index >= items.length - 1, onClick: () => go(index + 1) }, "下一条"));
      }

      function renderReview() {
        if (!checkResult) return null;
        const { stats, violations } = checkResult;
        const item = violations[hitIndex];
        const id = speaker ?? item?.review?.speakerId ?? item?.speakerId ?? "";
        const title = { "constraint-quote": "约束引文", "taboo-word": "说话禁忌", "knowledge-leak": "知识边界", "tag-conflict": "互斥标签" };
        const offset = item?.offset;
        const end = offset + (item?.length || item?.quote?.length || 0);
        return h("section", { "data-verdict": true, tabIndex: -1, style: S.section },
          h("div", { style: { ...S.row, justifyContent: "space-between" } },
            h("strong", { style: { color: stats.blockers ? C.danger : C.ok } }, stats.blockers ? stats.blockers + " 条阻断" : "无阻断项"),
            h("span", { style: S.small }, (stats.warnings || 0) + " 条提醒 · " + (stats.pending || 0) + " 待复核")),
          !item ? h("div", { style: S.small }, "未命中规则。动机、语气等仍需人工判断。") :
          h("div", null,
            pager(violations, hitIndex, i => { setSpeaker(null); setHitIndex(i); }, v => reviewName(v.review?.status) + " · " + v.quote),
            h("div", { style: { ...S.row, marginTop: 7 } },
              h("span", { style: S.chip(true) }, title[item.kind] || item.kind),
              h("strong", { style: { color: item.review ? C.accent : item.severity === "blocker" ? C.danger : C.warn } },
                item.review ? reviewName(item.review.status) : item.severity === "blocker" ? "阻断" : "提醒"),
              Number.isInteger(offset) ? h("button", { style: { ...S.ghost, marginLeft: "auto" }, onClick: () => locateQuote(item) }, "定位原句") : null),
            Number.isInteger(offset) ? h("div", { className: "np-quote" }, offset > 30 ? "…" : "",
              checkText.slice(Math.max(0, offset - 30), offset), h("mark", null, checkText.slice(offset, end)), checkText.slice(end, end + 30),
              end + 30 < checkText.length ? "…" : "") : null,
            h("div", null, item.reason),
            h("div", { style: S.small }, item.suggestion),
            Number.isInteger(offset) ? h("label", { style: { ...S.row, marginTop: 7 } },
              item.review ? "复核归属" : item.needsReview ? "核对归属" : "推测归属",
              h("select", { "aria-label": "说话人或视角", style: S.input, value: id, disabled: busy || !!item.review,
                onChange: e => setSpeaker(e.target.value) },
                h("option", { value: "" }, "旁白或不明"),
                id && !cards.some(c => c.personaId === id) ? h("option", { value: id }, "已移除的人物") : null,
                cards.map(c => h("option", { key: c.personaId, value: c.personaId }, c.name)))) : null,
            !checkChapter.trim() ? h("div", { style: { ...S.small, marginTop: 8 } }, "请填写章号并重查，即可保存逐条复核。") :
            h("div", null,
              h("div", { style: { ...S.row, marginTop: 8 } },
                item.review ? h("button", { style: S.ghost, disabled: busy, onClick: () => review(item, "pending", id) }, "撤销复核") :
                  ["revise", "falsePositive", "exception"].map(status => h("button", { key: status, style: { ...(status === "revise" ? S.primary : S.ghost), flex: "1 0 auto" },
                    disabled: busy, onClick: () => review(item, status, id) }, reviewName(status)))),
              h("div", { style: { ...S.small, marginTop: 6 } }, "只记录本章这份草稿的这一处。需修改会保留提醒。"))));
      }

      function renderChanges() {
        if (!batch) return null;
        const item = batch.items[changeIndex];
        const statusName = v => ({ accepted: "已采纳", rejected: "已忽略", stale: "需重提", pending: "待确认" })[v.status];
        const dirty = item && edits.current.has(item.personaId);
        return h("section", { "data-changes": true, tabIndex: -1, style: S.section },
          h("div", { style: { ...S.row, justifyContent: "space-between" } },
            h("strong", null, "第 " + batch.chapter + " 章 · " + (batch.mode === "model" ? "AI 提取" : "本地提取")),
            h("span", { style: S.small }, batch.items.filter(i => i.status === "pending").length + " 待确认")),
          batch.skipped ? h("div", { style: S.small }, "跳过 " + batch.skipped + " 项重复、无变化或证据不足的结果") : null,
          !item ? h("div", { style: S.small }, "没有可确认的新变化。可核对出场范围，或在人物卡手动记录。") :
          h("div", null,
            pager(batch.items, changeIndex, setChangeIndex, v => statusName(v) + " · " + v.name + " · " + changeLabel(v)),
            h("div", { style: { ...S.row, marginTop: 8 } },
              h("strong", null, item.name), h("span", { style: S.chip(true) }, changeLabel(item))),
            h("div", { style: S.row }, h("span", { style: S.small }, item.before || "未记录"),
              h("span", { "aria-hidden": true }, "→"), h("strong", { style: { color: C.accent } }, item.after)),
            h("div", { className: "np-quote" }, item.evidence),
            h("div", { style: S.row },
              h("button", { style: S.ghost, onClick: () => locateQuote({ offset: item.offset, quote: item.evidence }) }, "定位原句"),
              item.status === "pending" ? [
                h("button", { key: "reject", style: S.ghost, disabled: busy, onClick: () => decide(item, "reject") }, "忽略"),
                h("button", { key: "accept", style: S.primary, disabled: busy || dirty || item.locked, onClick: () => decide(item, "accept") }, "采纳到卡")
              ] : item.status === "rejected" ? h("button", { style: S.ghost, disabled: busy, onClick: () => decide(item, "restore") }, "恢复此条") :
              h("strong", { style: { color: item.status === "accepted" ? C.ok : C.warn } }, statusName(item))),
            h("div", { style: { ...S.small, marginTop: 7 } }, item.status === "stale" ? "卡片或原值有变化，请重新提取。" :
              dirty ? "此卡尚未保存，请保存后重新提取。" : item.locked ? "此卡已锁定，请解锁后重新提取。" :
              "只更新这张卡并保存引文。可在人物卡查看采纳记录。")));
      }

      function renderChapter() {
        const ooc = chapterMode === "ooc";
        const disabled = busy || !projectId || !checkText.trim();
        return h("div", { style: S.card, "data-chapter": true, tabIndex: -1 },
          h("div", { className: "np-modes", role: "group", "aria-label": "写后处理" },
            [["ooc", "逐条复核"], ["changes", "章末变化"]].map(([key, label]) =>
              h("button", { key, "aria-pressed": chapterMode === key, disabled: busy, onClick: () => setChapterMode(key) }, label))),
          h("div", { style: S.sub }, ooc ? "检查禁语、知识越界、规则引文和互斥标签。" : "提取新知、态度和称呼变化。逐条采纳后才更新人物卡。"),
          h("textarea", { ref: textRef, style: { ...S.area, minHeight: 92 }, value: checkText, readOnly: savingChange,
            onChange: e => { invalidate(); setCheckText(e.target.value); }, placeholder: "粘贴本章草稿…" }),
          h("div", { style: { ...S.row, marginTop: 4 } },
            ooc ? h("button", { style: S.primary, disabled, onClick: runCheck }, "检查 OOC") : [
              h("button", { key: "local", style: S.primary, disabled: disabled || !checkChapter.trim(), onClick: () => extract("local") }, "本地提取"),
              h("button", { key: "model", style: S.ghost, disabled: disabled || !checkChapter.trim(), onClick: () => extract("model") }, "AI 提取"),
              h("button", { key: "load", style: S.ghost, disabled: disabled || !checkChapter.trim(), onClick: () => extract("load") }, "恢复候选")],
            checkText && ooc ? h("button", { style: S.ghost, disabled: busy, onClick: () => { invalidate(); setCheckText(""); } }, "清空") : null),
          !ooc ? h("div", { style: { ...S.small, marginTop: 5 } }, !checkChapter.trim() ? "先填章号，再提取本章变化。" :
            "本地提取不联网。AI 发送前需确认。相同章号、正文和出场范围可恢复最近一次列表。") : null,
          ooc ? renderReview() : renderChanges());
      }

      function renderConstraints() {
        const active = constraints.filter(item => item.status === "active" &&
          (item.scope === "book" || cards.some(card => card.personaId === item.targetId)));
        return h("div", null,
          h("div", { "data-range": true, tabIndex: -1, style: S.card },
            h("div", { style: { ...S.row, justifyContent: "space-between" } }, h("strong", null, "本章工作台"),
              h("button", { style: S.ghost, onClick: () => reveal("[data-rule]") }, "管理约束 · " + active.length)),
            h("div", { style: S.small }, "使用已保存的人物卡。填入章号后可复核和提取变化。"),
            edits.current.size ? h("div", { style: { color: C.warn } }, `有 ${edits.current.size} 张人物卡尚未保存。`) : null,
            h("input", { style: S.input, inputMode: "numeric", "aria-label": "章号", readOnly: savingChange, value: checkChapter, onChange: e => { invalidate(); setCheckChapter(e.target.value); }, placeholder: "第几章" }),
            h("details", null, h("summary", null, cast.length ? `出场人物 · 已选 ${cast.length} 人` : "出场人物 · 默认含主角草稿和所有正式人物"),
              cards.map(card => h("label", { key: card.personaId, style: { display: "block" } },
                h("input", { type: "checkbox", disabled: savingChange, checked: cast.includes(card.personaId), onChange: e => {
                  invalidate();
                  setCast(e.target.checked ? [...cast, card.personaId] : cast.filter(id => id !== card.personaId));
                } }), `${card.name}${card.status === "draft" ? "（草稿）" : ""} · ${card.personaId}`))),
            h("div", { style: { ...S.row, marginTop: 5 } },
              h("button", { style: S.ghost, disabled: busy || !projectId, onClick: makeBrief }, "生成简报"),
              h("button", { style: S.ghost, disabled: busy || !projectId, onClick: exportSnapshot }, "导出快照"),
            ),
          ),
          brief ? h("div", { "data-brief": true, tabIndex: -1, style: S.card },
            h("div", { style: { ...S.row, justifyContent: "space-between" } },
              h("strong", null, "写作简报"),
              h("button", { style: S.ghost, onClick: copyBrief }, icon("copy"), "复制简报")),
            brief.json?.cast && brief.json?.bookRules ? h("div", { style: S.small },
              (brief.json.chapter ? "第 " + brief.json.chapter + " 章" : "未限章号") + " · " + brief.json.cast.length + " 人 · " +
              brief.json.bookRules.length + " 条全书规则" + (brief.json.truncated ? " · 内容有省略，请核对" : "")) : null,
            h("pre", { style: S.pre }, brief.markdown)) : null,
          snapshot ? h("div", { "data-snapshot": true, tabIndex: -1, style: S.card }, h("strong", null, "快照已导出"),
            h("div", { style: S.small }, `revision ${snapshot.personaRevision} · hash ${String(snapshot.hash).slice(0, 12)}…`)) : null,
          renderChapter(),
          h("div", { "data-rule": true, tabIndex: -1, style: S.card },
            h("strong", null, `约束台（${active.length} 条启用 / ${constraints.length} 条）`),
            h("div", { style: S.row },
              h("select", { style: { ...S.input, flex: 1 }, value: constraintDraft.scope, onChange: (e) => setConstraintDraft({ ...constraintDraft, scope: e.target.value, targetId: "" }) }, SCOPES.map(([id, label]) => h("option", { key: id, value: id }, label))),
              h("select", { style: { ...S.input, flex: 1 }, value: constraintDraft.kind, onChange: (e) => setConstraintDraft({ ...constraintDraft, kind: e.target.value }) }, KINDS.map(([id, label]) => h("option", { key: id, value: id }, label))),
              h("select", { style: { ...S.input, flex: 1 }, value: constraintDraft.strength, onChange: (e) => setConstraintDraft({ ...constraintDraft, strength: e.target.value }) }, STRENGTHS.map(([id, label]) => h("option", { key: id, value: id }, label))),
            ),
            h("div", { style: { ...S.row, marginTop: 4 } },
              h("select", { style: { ...S.input, flex: 1 }, disabled: constraintDraft.scope === "book", value: constraintDraft.targetId || "", onChange: (e) => setConstraintDraft({ ...constraintDraft, targetId: e.target.value }) },
                h("option", { value: "" }, constraintDraft.scope === "book" ? "全书" : "请选择目标角色"), cards.map((card) => h("option", { key: card.personaId, value: card.personaId }, card.name))),
            ),
            h("textarea", { style: S.area, value: constraintDraft.statement, onChange: (e) => setConstraintDraft({ ...constraintDraft, statement: e.target.value }), placeholder: "一句话，可执行：绝不拿阿沅做筹码。" }),
            h("div", { style: S.row },
              [["fromChapter", "起始章"], ["toChapter", "结束章"]].map(([key, label]) =>
                h("input", { key, style: { ...S.input, flex: 1 }, placeholder: label, value: constraintDraft[key] ?? "",
                  onChange: e => setConstraintDraft({ ...constraintDraft, [key]: e.target.value }) })),
              h("select", { style: { ...S.input, flex: 1 }, value: constraintDraft.enforcement || "both",
                onChange: e => setConstraintDraft({ ...constraintDraft, enforcement: e.target.value }) },
                [["both", "简报与检查"], ["brief", "仅简报"], ["check", "仅检查"]].map(([key, label]) =>
                  h("option", { key, value: key }, label)))),
            h("div", { style: { ...S.row, marginTop: 5 } },
              h("button", { style: S.primary, disabled: busy || !projectId, onClick: saveConstraint }, constraintDraft.constraintId ? "更新约束" : "保存约束"),
              constraintDraft.constraintId ? h("button", { style: S.ghost, onClick: () => setConstraintDraft({ scope: "book", kind: "taboo", strength: "hard", statement: "", targetId: "" }) }, "取消更新") : null,
              h("button", { style: S.ghost, disabled: busy || !projectId, onClick: loadConflicts }, "检查冲突"),
            ),
          ),
          conflicts ? h("div", { "data-conflicts": true, tabIndex: -1, style: S.card },
            h("strong", null, conflicts.length ? "发现 " + conflicts.length + " 处冲突" : "未发现规则或标签冲突"),
            conflicts.map(item => h("div", { key: item.conflictId, style: { marginTop: 4 } },
              item.label + " · " + (item.a?.text || "") + " ↔ " + (item.b?.text || ""), h("div", { style: S.small }, item.reason)))) : null,
          constraints.length ? h("div", { style: S.card }, constraints.map((item) => {
            const target = cards.find((card) => card.personaId === item.targetId);
            return h("div", { key: item.constraintId, style: { borderTop: `1px solid ${C.line}`, paddingTop: 4, marginTop: 4, opacity: item.status === "active" ? 1 : 0.55 } },
              h("div", { style: S.row },
                h("span", { style: S.chip(item.strength === "hard") }, STRENGTH_LABEL[item.strength] || item.strength),
                h("span", { style: S.small }, `${SCOPES.find(([id]) => id === item.scope)?.[1] || item.scope} / ${KINDS.find(([id]) => id === item.kind)?.[1] || item.kind} / ${item.scope === "book" ? "全书" : target?.name || "待指定角色"}`),
                h("button", { style: S.ghost, disabled: busy, onClick: () => {
                  if (constraintDraft.statement.trim() && constraintDraft.constraintId !== item.constraintId &&
                    !window.confirm("放弃当前未保存的约束输入，改为编辑这条规则？")) return;
                  reveal("[data-rule]");
                  setConstraintDraft({
                  constraintId: item.constraintId, expectedRevision: item.revision, scope: item.scope,
                  targetId: target?.personaId || "", statement: item.statement, strength: item.strength, kind: item.kind,
                  fromChapter: item.fromChapter, toChapter: item.toChapter, enforcement: item.enforcement,
                }); } }, item.scope !== "book" && !target ? "重新指定" : "编辑"),
                item.status !== "active" ? h("span", { style: S.chip(false) }, "已停用") : null,
              ),
              h("div", null, item.statement),
              h("div", { style: S.small }, `${item.fromChapter || "开篇"} 至 ${item.toChapter || "结尾"} · ${item.enforcement === "brief" ? "仅简报" : item.enforcement === "check" ? "仅检查" : "简报与检查"}`),
              h("div", { style: { ...S.row, marginTop: 3 } },
                h("button", { style: S.ghost, disabled: busy, onClick: () => toggleConstraint(item) }, item.status === "active" ? "停用" : "启用"),
                h("button", { style: S.danger, disabled: busy, onClick: () => deleteConstraint(item) }, "删除"),
              ),
            );
          })) : null,
        );
      }

      function renderSettings() {
        return h("div", null,
          h("div", { style: S.card },
            h("strong", null, "底色 · " + theme.name),
            h("div", { style: { ...S.row, marginTop: 5 } },
              BG_THEMES.map((item) => h("button", {
                key: item.id, title: item.name, "aria-pressed": item.id === bgId, "aria-label": `底色：${item.name}`,
                onClick: () => setBgId(item.id),
                style: { width: 30, height: 30, borderRadius: 999, padding: 0, cursor: "pointer", background: item.bg === "transparent" ? "var(--dsw-alias-bg-l1,#fff)" : item.bg, border: item.id === bgId ? `2px solid ${C.accent}` : `1px solid ${C.line}` },
              })),
            ),
          ),
          settings ? h("div", { style: S.card },
            h("strong", null, "隐私与检索"),
            h("label", { style: { ...S.row, marginTop: 5 } },
              h("input", { type: "checkbox", disabled: busy || Boolean(settings.settingsWarning), checked: Boolean(settings.storeSourceSnapshot), onChange: (e) => saveSettings({ storeSourceSnapshot: e.target.checked }) }),
              h("span", null, "保留导入原文快照（默认关；关时只存元数据/短证据）"),
            ),
            h("label", { style: { ...S.row, marginTop: 5 } },
              h("input", { type: "checkbox", disabled: busy || Boolean(settings.settingsWarning), checked: Boolean(settings.allowWebSearch), onChange: (e) => saveSettings({ allowWebSearch: e.target.checked }) }),
              h("span", null, "允许联网检索"),
            ),
            h("div", { style: S.small }, `数据目录：${data?.dataRoot || ""}`),
            h("div", { style: S.small }, `标签：${allTags.length} 个（自定义 ${customTagCount} 个）`),
          ) : null,
          h("div", { style: S.card }, h("div", { style: S.small }, `dsh-novel-persona ${data?.packageVersion || VERSION} · 只写 .dsh-novel-persona/ · 不写正文、不碰其他插件`)),
        );
      }

      const hasProjects = Boolean(data?.projects?.length);
      const creating = newProject || !hasProjects;
      return h("div", { className: "np-panel", style: { ...S.root,
        background: theme.bg === "transparent" ? "var(--dsw-alias-bg-base,#f5f7fb)" : theme.bg } },
        h("style", null, PANEL_CSS),
        h("div", { className: "np-head" },
          h("div", { className: "np-toolbar" },
            icon("book", 19),
            h("select", { style: S.input, "aria-label": "当前项目", disabled: busy || !hasProjects, value: projectId,
              onChange: e => switchProject(e.target.value) },
              h("option", { value: "" }, hasProjects ? "选择项目" : "还没有项目"),
              (data?.projects || []).map(project => h("option", { key: project.projectId, value: project.projectId }, project.title)),
            ),
            hasProjects ? h("button", { style: S.ghost, disabled: busy, "aria-expanded": creating, title: "新建项目",
              onClick: () => { setNewProject(!newProject); if (bodyRef.current) bodyRef.current.scrollTop = 0; } }, icon("plus", 14), "项目") : null,
            h("button", { style: S.ghost, disabled: busy, onClick: refresh, title: "刷新项目数据" }, icon("refresh", 14), "刷新"),
          ),
          h("nav", { className: "np-nav", "aria-label": "人设导航" },
            [["people", "人物"], ["tags", "标签"], ["learn", "学习"], ["constraints", "约束"], ["settings", "设置"]].map(([id, label]) =>
              h("button", { key: id, style: S.tab(tab === id), "aria-pressed": tab === id,
                onClick: () => { setTab(id); if (bodyRef.current) bodyRef.current.scrollTop = 0; } }, label))),
        ),
        settings?.settingsWarning ? h("div", { style: S.error }, settings.settingsWarning) : null,
        error ? h("div", { role: "alert", style: { ...S.error, ...S.row, margin: 4, maxHeight: "25%", overflow: "auto" } },
          h("span", { style: { flex: 1 } }, error),
          h("button", { style: S.ghost, "aria-label": "关闭错误", onClick: () => setError("") }, icon("close", 14))) : null,
        notice ? h("div", { role: "status", style: { ...S.notice, margin: 4 } }, notice) : null,
        h("div", { className: "np-body", ref: bodyRef, key: tab + (tab === "people" && editing ? selectedCardId : "") },
          creating && (hasProjects || tab === "people" || tab === "constraints") ? h("div", { style: S.card },
            h("strong", { style: { display: "block", marginBottom: 6 } }, "新建项目"),
            h("div", { style: S.row },
              h("input", { style: S.input, value: title, "aria-label": "书名", placeholder: "输入书名或项目名", autoFocus: newProject,
                disabled: busy, onChange: e => setTitle(e.target.value),
                onKeyDown: e => {
                  if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
                  if (e.key === "Enter" && !busy && title.trim()) { e.preventDefault(); e.stopPropagation(); void createProject(); }
                  if (e.key === "Escape" && hasProjects) { e.stopPropagation(); setNewProject(false); }
                } }),
              h("button", { style: S.primary, disabled: busy || !title.trim(), onClick: createProject }, "创建项目"),
              hasProjects ? h("button", { style: S.ghost, disabled: busy, onClick: () => setNewProject(false) }, "取消") : null,
            ),
          ) : null,
          tab === "people" ? renderPeople() : null,
          tab === "tags" ? renderTags() : null,
          tab === "learn" ? renderLearn() : null,
          tab === "constraints" ? renderConstraints() : null,
          tab === "settings" ? renderSettings() : null,
        ),
      );
    }

    const TAB_ID = "dsh-novel-persona";
    const TAB_KIND = "novel-persona";

    function OpenButton({ open }) {
      const [failed, setFailed] = React.useState(false);
      const [hover, setHover] = React.useState(false);
      return h("button", {
        type: "button", className: "np-open", "aria-label": failed ? "重试打开人设面板" : "打开人设面板",
        title: failed ? "人设面板打开失败，点击重试或重载插件" : "打开人设面板 · 人物卡、写作简报与检查",
        onClick: async () => {
          try { await open(); setFailed(false); }
          catch (error) { setFailed(true); console.error("[novel-persona] openTab", error); }
        },
        onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false),
        style: {
          display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", height: 30, flexShrink: 0,
          border: "1px solid " + (hover ? C.accent : C.line), background: hover ? C.accentSoft : C.card,
          color: failed ? C.danger : C.accent, borderRadius: 8, padding: "0 9px", cursor: "pointer",
          fontSize: 12, fontWeight: 600, fontFamily: C.sans,
        },
      }, icon("persona", 17), failed ? "重试" : "人设");
    }

    return {
      inject: ["slots", "remote"],
      async apply(ctx) {
        let remote = null;
        try {
          const dispose = await ctx.remote.$mount(REMOTE);
          remote = ctx.get("remote.personaPanel") ?? null;
          if (typeof dispose === "function") ctx.effect(() => () => { try { dispose(); } catch { /* gone */ } });
          if (!remote) console.error("[novel-persona] remote.personaPanel 未注册");
        } catch (e) { console.error("[novel-persona] remote mount 失败", e); }

        const seat = ctx.inject(["sidebarRightTabs", "sidebarRight"], (scoped) => {
          const tabs = scoped.get("sidebarRightTabs");
          const right = scoped.get("sidebarRight");
          if (!tabs || !right) return;
          scoped.effect(() => tabs.register({
            id: TAB_ID, kind: TAB_KIND, priority: "extension", keepMounted: true, title: () => "人设",
            guide: [{ id: TAB_ID, order: 24, icon: ({ size } = {}) => icon("persona", size || 18), title: () => "人设", description: () => "人物卡、最高约束、标签与写法" }],
          }), "novel-persona: tab type");
          scoped.effect(() => scoped.slots.inject("sidebar.right.pane.tab", () => scoped.slots.register(
            { name: "sidebar.right.pane.tab", key: TAB_ID, inject: (sessionId) => ({ sessionId, remote }) }, Panel)), "novel-persona: tab body");
          scoped.effect(() => scoped.slots.inject("conversation.session.header.utilities", () => scoped.slots.register(
            { name: "conversation.session.header.utilities", id: "dsh-novel-persona-open", order: 38,
              inject: () => ({ open: () => right.openTab(TAB_KIND) }) }, OpenButton)), "novel-persona: header button");
        });
        ctx.effect(() => () => { try { seat?.(); } catch { /* gone */ } });
      },
    };
  },
});
