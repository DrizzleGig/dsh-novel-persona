// Build data/tags/zh-core.json — 304 built-in tags, 11 dimensions.
// Kept in the repo so the tag dictionary can be reviewed/regenerated.
import fs from "node:fs";
import path from "node:path";

const LISTS = {
  temperament: [
    "冷静", "热血", "温和", "阴郁", "疯批", "疏离", "张扬", "克制", "慵懒", "锋利",
    "憨直", "狡黠", "端庄", "痞气", "清冷", "悲悯", "厌世", "天真", "沉稳", "跳脱",
    "偏执", "温吞", "凌厉", "散漫", "神秘", "质朴", "贵气", "野性",
  ],
  moral: [
    "守序善良", "中立善良", "混乱善良", "守序中立", "绝对中立", "混乱中立", "守序邪恶", "中立邪恶",
    "混乱邪恶", "利他", "利己", "功利", "原则主义", "结果主义", "有仇必报", "以德报怨",
    "偏私", "大义灭亲", "道德洁癖", "灰色手段", "不伤无辜", "弱肉强食", "众生平等", "忠于承诺",
  ],
  motivation: [
    "复仇", "守护", "求生", "野心", "求知", "自由", "赎罪", "归属", "证明自己", "约定",
    "爱", "权力", "财富", "长生", "真相", "正义", "家族", "师门", "信仰", "执念",
    "好奇", "安全感", "被看见", "弥补遗憾", "打破规则", "回家",
  ],
  action: [
    "谋定后动", "直觉冲动", "正面碾压", "借势布局", "示弱钓鱼", "极端执行", "谨慎试探", "先发制人",
    "后发制人", "以退为进", "斩草除根", "留有余地", "单打独斗", "借力打力", "规则内博弈", "掀桌",
    "隐忍", "爆发", "迂回", "直球", "精细", "粗放", "风险偏好", "风险厌恶",
    "计划控", "即兴", "拖延", "雷厉风行", "慢热", "反复横跳",
  ],
  social: [
    "强势支配", "平等合作", "讨好回避", "毒舌", "寡言", "操控", "护短", "边界感强",
    "黏人", "疏离", "观察型", "自来熟", "礼貌疏远", "咄咄逼人", "以柔克刚", "仗义",
    "凉薄", "重情", "恩怨分明", "不记仇", "慕强", "怜弱", "社恐", "社牛",
    "领导者", "跟随者", "独狼", "黏合剂",
  ],
  emotion: [
    "外放", "内敛", "口是心非", "回避型", "焦虑型", "安全型", "恐惧型", "慢热",
    "占有欲", "控制欲", "依赖", "独立", "多疑", "轻信", "深情", "薄情",
    "念旧", "向前看", "容易心软", "铁石心肠", "浪漫", "务实", "害羞", "坦荡",
    "压抑", "爆发型", "补偿型", "救赎型",
  ],
  stress: [
    "战斗", "逃跑", "冻结", "讨好", "理性拆解", "自毁", "迁怒", "孤立",
    "寻求支持", "硬扛", "崩溃", "麻木", "暴怒", "冷处理", "过度计划", "冒险",
    "弃子", "保护他人", "说谎", "坦白",
  ],
  flaw: [
    "傲慢", "多疑", "心软", "执念", "自卑", "控制欲", "逃避", "冲动",
    "轻信", "道德洁癖", "优柔寡断", "刚愎自用", "记仇", "嗜杀", "贪财", "好色",
    "酗酒", "赌性", "虚荣", "嫉妒", "冷漠", "讨好", "自毁", "嘴硬",
    "路痴", "社恐", "迟钝", "过度保护", "不信任", "无安全感",
  ],
  speech: [
    "短句", "长句", "文言", "口语", "毒舌", "敬语", "命令式", "反问",
    "沉默", "口癖", "称呼习惯", "少用形容词", "爱用比喻", "爱掉书袋", "直白", "委婉",
    "阴阳怪气", "温柔", "冷硬", "语速快", "语速慢", "结巴", "自言自语", "爱打断",
    "不爱解释", "爱说教", "爱开玩笑", "不会撒谎", "撒谎不眨眼", "爱用典故",
  ],
  arc: [
    "冷漠→守护", "天真→清醒", "懦弱→担当", "复仇→放下", "利己→利他", "守序→质疑",
    "混乱→建立", "自卑→自信", "傲慢→谦卑", "依赖→独立", "逃避→面对", "仇恨→理解",
    "工具人→自我", "理想→现实", "现实→理想", "孤独→连接", "暴戾→克制", "克制→爆发",
    "迷茫→信念", "信念→崩塌",
  ],
  archetype: [
    "废柴逆袭", "天才流", "重生", "穿越", "系统", "马甲", "团宠", "美强惨",
    "病娇", "忠犬", "白月光", "朱砂痣", "黑月光", "疯批美人", "高岭之花", "狐狸精",
    "绿茶", "白莲花", "圣母", "圣父", "龙傲天", "玛丽苏", "万人迷", "扫把星",
    "天选之子", "反派BOSS", "幕后黑手", "扮猪吃虎", "大器晚成", "少年感", "爹系", "妈系",
    "姐系", "妹系", "犬系", "猫系", "狼系", "狐系", "蛇系", "病弱",
  ],
};

const DIMENSIONS = {
  temperament: {
    label: "气质底色",
    summary: (name) => `${name}是角色最外显的情绪底色，决定旁人第一眼感到的温度与距离。`,
    markers: (name) => [`遇到陌生场合先呈现${name}`, `压力下${name}更明显`, `做选择时受${name}影响`],
    craft: (name) => [`用动作和旁人反应托出${name}，少用形容词直说`, `在关键选择上让${name}决定取舍`],
    pitfalls: (name) => [`只写“${name}”标签，没有可观察行为`, `每场戏都用同一种${name}，读者疲劳`],
  },
  moral: {
    label: "道德坐标",
    summary: (name) => `${name}是价值排序与底线：冲突时他把什么放在前面。`,
    markers: (name) => [`利益冲突时优先${name}`, `被逼到墙角仍守/弃这条线`],
    craft: (name) => [`用两难选择证明${name}，不用宣言`, `让代价可见`],
    pitfalls: (name) => [`口号化，没有代价`, `道德标签和行为相反`],
  },
  motivation: {
    label: "核心驱动",
    summary: (name) => `${name}是核心驱动：他为什么行动、为什么不肯停。`,
    markers: (name) => [`长期目标围绕${name}`, `失去${name}会失控`],
    craft: (name) => [`把${name}落到具体物件/人/承诺`, `让动机和恐惧互相拉扯`],
    pitfalls: (name) => [`动机只在台词里`, `用${name}解释一切`],
  },
  action: {
    label: "行为风格",
    summary: (name) => `${name}是做事方式：遇到目标时先做什么。`,
    markers: (name) => [`行动前/行动中呈现${name}`, `资源不足时更依赖${name}`],
    craft: (name) => [`写步骤和代价，不写“他很聪明”`, `让${name}失败一次`],
    pitfalls: (name) => [`方法永远成功，没有风险`, `用旁白夸计谋`],
  },
  social: {
    label: "社交姿态",
    summary: (name) => `${name}是社交姿态：他怎么靠近、推开、试探别人。`,
    markers: (name) => [`对陌生人/亲近的人呈现${name}`, `边界被碰时反应明显`],
    craft: (name) => [`用称呼、距离、打断/沉默写${name}`, `让姿态随对象变化`],
    pitfalls: (name) => [`对所有人都一个态度`, `把没礼貌当个性`],
  },
  emotion: {
    label: "情感依恋",
    summary: (name) => `${name}是情感/依恋方式：他怎么表达在意、怎么处理靠近。`,
    markers: (name) => [`亲密关系里呈现${name}`, `被拒绝/被需要时更明显`],
    craft: (name) => [`让动作和台词错位`, `写他做不到的那一步`],
    pitfalls: (name) => [`只写甜/虐，不写机制`, `用标签代替具体互动`],
  },
  stress: {
    label: "压力反应",
    summary: (name) => `${name}是压力反应：危机下身体先做什么。`,
    markers: (name) => [`危机第一反应是${name}`, `压力越大越明显`],
    craft: (name) => [`写身体反应先于台词`, `让压力反应和平时性格形成反差`],
    pitfalls: (name) => [`所有角色都理性应对`, `压力反应没有代价`],
  },
  flaw: {
    label: "缺陷破绽",
    summary: (name) => `${name}是缺陷/破绽：它会让人做错选择、付出代价。`,
    markers: (name) => [`关键选择被${name}拖累`, `别人能利用${name}`],
    craft: (name) => [`让${name}赢一次，再让角色付出代价`, `让缺陷和优点同源`],
    pitfalls: (name) => [`缺陷只是萌点，从不坏事`, `用缺陷当借口，不写后果`],
  },
  speech: {
    label: "说话方式",
    summary: (name) => `${name}是说话方式标签，关注句子怎么出来，不是性格本身。`,
    markers: (name) => [`对话中稳定出现${name}`, `紧张/亲密时更明显`],
    craft: (name) => [`用对话样本校准${name}，不靠形容词`, `让说话方式随关系/情境轻微变化`],
    pitfalls: (name) => [`每个角色都同一种口癖`, `为风格牺牲信息`],
  },
  arc: {
    label: "成长弧光",
    summary: (name) => `${name}是成长弧光，不是性格标签；它描述从哪到哪的变化。`,
    markers: (name) => [`早期呈现“${name.split("→")[0]}”`, `转折后走向“${name.split("→")[1] || name}”`, `内核保留一处不变`],
    craft: (name) => [`把弧光落到 3 个具体选择，而不是旁白宣布`, `让旧习惯在关键时刻回潮`],
    pitfalls: (name) => [`弧光一夜完成，没有代价`, `只写“成长了”，不写失去了什么`],
  },
  archetype: {
    label: "主角原型",
    summary: (name) => `${name}是网文/同人常见的角色原型标签，用于检索和组合，不等同于完整人设。`,
    markers: (name) => [`常以${name}的核心困境出场`, `关系/剧情围绕${name}展开`],
    craft: (name) => [`先写${name}的代价，再写爽点`, `给${name}一个反套路的具体行为`],
    pitfalls: (name) => [`把原型当人设，角色变成模板`, `只堆标签，不写选择和代价`],
  },
};

// Hand-written detail for high-frequency tags. Labels in incompatible/synergies
// are resolved to ids after the id map exists.
const DETAILS = {
  冷静: {
    aliases: ["沉着", "镇定", "理智"],
    summary: "情绪起伏小，先判断再行动；压力下反而更安静。",
    markers: ["说话短", "不轻易表态", "先观察后出手", "危机中先处理事务"],
    craft: ["用动作和环境细节代替情绪直述", "关键句短，句末收住", "留白，不解释"],
    pitfalls: ["写成没有感情的机器", "用“冷静”当万能解释"],
    incompatible: ["冲动", "疯批"],
    synergies: ["谋定后动", "理性拆解"],
  },
  疯批: {
    aliases: ["疯癫", "极端", "病态张扬"],
    summary: "情绪表达极端、规则感弱，爱与伤害同源；不是“无动机的神经病”。",
    markers: ["笑着做狠事", "突然翻脸", "用亲密称呼说威胁"],
    craft: ["短句 + 反差动作", "不解释动机", "让旁人反应衬他的失控"],
    pitfalls: ["只写“疯”不写“为什么疯”", "把残忍当魅力"],
    incompatible: ["绝对中立", "克制"],
    synergies: ["偏执", "占有欲", "自毁"],
  },
  疏离: {
    aliases: ["冷淡", "距离感", "不亲近"],
    summary: "习惯与人保持距离，不主动进入别人的情绪，也不轻易让人进入自己。",
    markers: ["少主动开口", "不接情绪话", "礼貌但不停留"],
    craft: ["用空间距离写", "让一次例外暴露在意"],
    pitfalls: ["写成面瘫", "疏离但没有渴望"],
    incompatible: ["自来熟", "黏人"],
    synergies: ["清冷", "观察型"],
  },
  温和: {
    aliases: ["温柔", "和善", "好说话"],
    summary: "待人接物不锋利，先给出善意；但温和不等于没有底线。",
    markers: ["先听后说", "给台阶", "冲突时降速"],
    craft: ["用细节照顾写", "让温和在底线处断裂一次"],
    pitfalls: ["写成软弱", "没有脾气"],
    incompatible: [],
    synergies: ["克制", "同理心"],
  },
  张扬: {
    aliases: ["高调", "外放", "耀眼"],
    summary: "能量向外，喜欢被看见，做事带表演性。",
    markers: ["先出声", "主动占场", "不怕冲突"],
    craft: ["用场面调度写", "让张扬付出代价"],
    pitfalls: ["只写吵", "没有内在"],
    incompatible: ["寡言", "观察型"],
    synergies: ["热血", "领导者"],
  },
  克制: {
    aliases: ["自控", "收敛", "隐忍"],
    summary: "把情绪和欲望收住，不轻易越线；克制不是没有，是不让它出来。",
    markers: ["话到嘴边停住", "手先握紧", "越在意越不表现"],
    craft: ["写“没做”的动作", "用留白和停顿"],
    pitfalls: ["写成无欲", "克制没有代价"],
    incompatible: ["爆发型"],
    synergies: ["冷静", "内敛"],
  },
  守序善良: {
    aliases: ["好人", "正道"],
    summary: "相信规则与善意，愿意为他人承担；冲突时先问“这样对不对”。",
    markers: ["守承诺", "不伤无辜", "给对手留路"],
    craft: ["用代价证明善良不是软弱", "让他怀疑一次规则"],
    pitfalls: ["圣母化", "善良没有边界"],
    incompatible: ["混乱邪恶", "弱肉强食"],
    synergies: ["忠于承诺", "不伤无辜"],
  },
  灰色手段: {
    aliases: ["务实", "手段不干净", "结果导向"],
    summary: "为了结果可以弄脏手，但不等于没有底线；关键是底线画在哪。",
    markers: ["先算代价", "接受交易", "不介意骗对手"],
    craft: ["把底线具体化", "让手段反噬一次"],
    pitfalls: ["无所不能", "没有代价"],
    incompatible: ["道德洁癖"],
    synergies: ["功利", "谋定后动"],
  },
  偏私: {
    aliases: ["护短", "自己人优先", "偏心"],
    summary: "对自己人一套标准，对外人另一套；公平不是他的第一价值。",
    markers: ["先护自己人", "对外人更冷", "为亲近的人破例"],
    craft: ["用两次对照写", "让偏私伤到无辜"],
    pitfalls: ["只写护短萌点", "没有代价"],
    incompatible: ["众生平等"],
    synergies: ["重情", "护短"],
  },
  复仇: {
    aliases: ["报仇", "血债血偿"],
    summary: "被过去钉住，行动的第一驱动力是让伤害过他的人付出代价。",
    markers: ["记住细节", "拒绝放下", "把复仇放在关系前面"],
    craft: ["写复仇的代价", "让目标近在眼前时犹豫"],
    pitfalls: ["复仇变爽文流水账", "没有道德重量"],
    incompatible: [],
    synergies: ["执念", "隐忍"],
  },
  守护: {
    aliases: ["保护", "看护"],
    summary: "把某个人/某件事放在自己前面，行动围绕“不让他失去”。",
    markers: ["先挡在前面", "报喜不报忧", "过度保护"],
    craft: ["让守护变成控制", "写被守护者的感受"],
    pitfalls: ["守护没有边界", "被守护者只是道具"],
    incompatible: [],
    synergies: ["重情", "过度保护"],
  },
  证明自己: {
    aliases: ["争一口气", "不甘心", "要被看见"],
    summary: "长期被低估，行动是为了让某个人/世界承认“我可以”。",
    markers: ["对轻视敏感", "赢了也不满足", "反复确认"],
    craft: ["让证明对象具体化", "写到手后仍空"],
    pitfalls: ["只写打脸", "没有内在空洞"],
    incompatible: [],
    synergies: ["自卑", "野心"],
  },
  谋定后动: {
    aliases: ["布局", "算计", "先计划"],
    summary: "先收集信息、算清代价，再出手；不是不冒险，是不打无准备的仗。",
    markers: ["先问再看", "留后手", "把对手的选项算进去"],
    craft: ["写信息差和步骤", "让计划失败一次"],
    pitfalls: ["计谋万能", "旁白夸聪明"],
    incompatible: ["直觉冲动"],
    synergies: ["冷静", "规则内博弈"],
  },
  正面碾压: {
    aliases: ["硬刚", "实力压制"],
    summary: "不绕弯，用绝对实力/气势压过去；爽点在“挡不住”。",
    markers: ["先亮底牌", "不谈判", "越拦越推"],
    craft: ["先写对手的强，再写碾压", "给碾压一个代价"],
    pitfalls: ["对手降智", "一路平推没有张力"],
    incompatible: ["示弱钓鱼"],
    synergies: ["张扬", "雷厉风行"],
  },
  示弱钓鱼: {
    aliases: ["扮猪吃虎", "钓鱼", "引蛇出洞"],
    summary: "故意露破绽，让对方先动；真正的杀招在后面。",
    markers: ["先退一步", "装不懂", "等对方先亮牌"],
    craft: ["让读者看到两层", "钓鱼有风险"],
    pitfalls: ["对手必上当", "装弱装到真弱"],
    incompatible: ["正面碾压"],
    synergies: ["谋定后动", "隐忍"],
  },
  毒舌: {
    aliases: ["嘴毒", "损", "刻薄"],
    summary: "用锋利的话保持距离/表达在意；毒舌不是没礼貌，是有选择地扎人。",
    markers: ["先挑痛处", "用玩笑包刀", "对亲近的人更毒"],
    craft: ["让毒舌有信息量", "被扎的人有反应"],
    pitfalls: ["为毒而毒", "所有人都受着"],
    incompatible: ["温柔"],
    synergies: ["嘴硬", "口是心非"],
  },
  寡言: {
    aliases: ["话少", "沉默", "惜字如金"],
    summary: "不靠说话建立关系，信息从动作和选择里出来。",
    markers: ["能点头就不开口", "一开口是重点", "沉默有压力"],
    craft: ["用别人解读他的沉默", "关键句给足重量"],
    pitfalls: ["沉默等于没性格", "全程不说话"],
    incompatible: ["自来熟", "爱说教"],
    synergies: ["观察型", "冷硬"],
  },
  护短: {
    aliases: ["护自己人", "偏心", "不容欺负"],
    summary: "自己人只能自己说，外人碰一下都不行；护短是关系立场，不是道德判断。",
    markers: ["先站队再讲理", "对外人冷", "为亲近的人破例"],
    craft: ["用两次对照写", "让护短撞上更大的原则"],
    pitfalls: ["护短没有代价", "双标到读者反感"],
    incompatible: ["众生平等"],
    synergies: ["重情", "偏私"],
  },
  口是心非: {
    aliases: ["嘴硬", "傲娇", "说反话"],
    summary: "用反话/责怪表达在意；被戳穿先否认、后沉默。",
    markers: ["说“随你”其实在等挽留", "用“笨死了”表达关心", "被道谢时转移话题"],
    craft: ["让动作和台词相反", "不点破", "用第三方视角揭穿"],
    pitfalls: ["写成纯傲娇模板", "每句都反话，读者疲劳"],
    incompatible: ["坦荡", "直白"],
    synergies: ["嘴硬", "慢热", "护短"],
  },
  回避型: {
    aliases: ["逃跑型依恋", "一靠近就退"],
    summary: "想要亲密，但亲密一近就后退；用距离保护自己。",
    markers: ["关系升温时找理由离开", "不主动定义关系", "用忙/累挡回"],
    craft: ["写他退的那一步", "让一次没退成"],
    pitfalls: ["写成不爱", "回避没有渴望"],
    incompatible: ["黏人"],
    synergies: ["内敛", "独立"],
  },
  占有欲: {
    aliases: ["独占", "控制", "吃醋"],
    summary: "把在意变成“只能是我的”；不是爱得更深，是更怕失去。",
    markers: ["记对方和谁来往", "用照顾之名限制", "被拒绝时更强硬"],
    craft: ["让占有欲伤到对方", "写他意识到但停不下来"],
    pitfalls: ["把控制写成甜", "没有边界感"],
    incompatible: ["自由"],
    synergies: ["偏执", "控制欲"],
  },
  冻结: {
    aliases: ["僵住", "大脑空白", "动不了"],
    summary: "危机时身体先僵住，事后才反应过来；不是不勇敢，是系统过载。",
    markers: ["关键一秒不动", "事后手抖", "反复回放"],
    craft: ["写身体细节", "让旁人误判他胆小"],
    pitfalls: ["写成废物", "每次都冻结没有变化"],
    incompatible: ["战斗"],
    synergies: ["自卑", "内敛"],
  },
  理性拆解: {
    aliases: ["分析", "拆问题", "先算"],
    summary: "用结构/信息把危机拆小；情绪延后处理。",
    markers: ["先问变量", "列步骤", "把恐惧改写成任务"],
    craft: ["让理性有算不到的东西", "情绪在事后反扑"],
    pitfalls: ["理性万能", "没有情绪"],
    incompatible: ["崩溃"],
    synergies: ["冷静", "谋定后动"],
  },
  自毁: {
    aliases: ["自我破坏", "把自己搭进去"],
    summary: "用伤害自己的方式解决问题/表达情绪；不是不怕死，是觉得自己不值得。",
    markers: ["先把自己当筹码", "拒绝帮助", "成功后更空"],
    craft: ["让自毁有逻辑", "写旁人看见"],
    pitfalls: ["自毁当酷", "没有求生欲"],
    incompatible: ["求生"],
    synergies: ["执念", "无安全感"],
  },
  傲慢: {
    aliases: ["自大", "看不起人"],
    summary: "把自己放在别人上面，听不进劝；傲慢通常有真本事，也有盲区。",
    markers: ["先下判断", "不屑解释", "输不起"],
    craft: ["让傲慢赢一次，再输一次", "写他看不见的人"],
    pitfalls: ["只会嘴上狂", "没有能力支撑"],
    incompatible: ["自卑"],
    synergies: ["张扬", "刚愎自用"],
  },
  心软: {
    aliases: ["下不了手", "容易动摇"],
    summary: "关键时刻被同情/旧情拖住；心软是选择，不是无能。",
    markers: ["放过一次", "替对方找理由", "事后后悔"],
    craft: ["让心软付出代价", "下一次仍然心软"],
    pitfalls: ["心软误事但没有后果", "写成圣母"],
    incompatible: ["铁石心肠"],
    synergies: ["重情", "容易心软"],
  },
  执念: {
    aliases: ["放不下", "钻牛角尖"],
    summary: "有一件事/一个人过不去，所有选择都会绕回它。",
    markers: ["反复提", "收集相关物", "拒绝替代"],
    craft: ["让执念和现实冲突", "写执念的温柔面"],
    pitfalls: ["执念变复读", "没有代价"],
    incompatible: [],
    synergies: ["复仇", "偏执"],
  },
  短句: {
    aliases: ["句子短", "惜字"],
    summary: "说话以短句为主，停顿多，信息密度高。",
    markers: ["一句话三五个字", "少用连接词", "用沉默补"],
    craft: ["短句配动作", "关键处再短"],
    pitfalls: ["短到没有信息", "所有人都短句"],
    incompatible: ["长句"],
    synergies: ["寡言", "冷硬"],
  },
  反问: {
    aliases: ["用问题回答", "反将一军"],
    summary: "不直接回答，用问题把压力推回去。",
    markers: ["“你觉得呢”", "重复对方的话", "用问题设陷阱"],
    craft: ["反问要有目的", "被反问的人有反应"],
    pitfalls: ["每句都反问", "显得油"],
    incompatible: ["直白"],
    synergies: ["狡黠", "谋定后动"],
  },
  口癖: {
    aliases: ["口头禅", "习惯用语"],
    summary: "稳定的语言习惯，能让人不看名字认出他。",
    markers: ["固定词/语气", "紧张时更多", "被别人模仿"],
    craft: ["口癖不超过 2 个", "随关系变化"],
    pitfalls: ["口癖太多", "只靠口癖区分角色"],
    incompatible: [],
    synergies: ["称呼习惯"],
  },
  "冷漠→守护": {
    aliases: ["从冷到暖", "被驯化"],
    summary: "从“与我无关”走到“我来挡”；不是变温柔，是有了要护的人。",
    markers: ["前期不沾事", "中期破例", "后期主动挡"],
    craft: ["用三次选择写变化", "让旧冷漠回潮"],
    pitfalls: ["一夜转性", "只写甜"],
    incompatible: [],
    synergies: ["疏离", "守护"],
  },
  "天真→清醒": {
    aliases: ["成长", "看清世界"],
    summary: "从相信规则/好人，到看见代价和灰色；清醒不是变坏。",
    markers: ["前期轻信", "中期被骗", "后期仍选择善意"],
    craft: ["让代价具体", "保留一点天真"],
    pitfalls: ["黑化即成长", "说教"],
    incompatible: [],
    synergies: ["天真", "理想→现实"],
  },
  美强惨: {
    aliases: ["又美又强又惨", "战损"],
    summary: "外形/能力都强，但命运持续收走他在意的东西；爽与虐同源。",
    markers: ["越强越失去", "伤/病/旧账", "拒绝被同情"],
    craft: ["先写强，再写代价", "惨不能只靠旁白"],
    pitfalls: ["为惨而惨", "只剩设定"],
    incompatible: [],
    synergies: ["偏执", "执念", "清冷"],
  },
  病娇: {
    aliases: ["偏执爱", "危险恋人"],
    summary: "以爱为名的极端占有；温柔和伤害同源，不能只写萌。",
    markers: ["过度关注", "排除威胁", "自伤/伤人"],
    craft: ["写日常里的控制", "让被爱者有窒息感"],
    pitfalls: ["美化控制", "没有边界"],
    incompatible: ["绝对中立"],
    synergies: ["占有欲", "偏执", "口是心非"],
  },
  团宠: {
    aliases: ["被 everyone 宠", "团宠主角"],
    summary: "被一群人真心偏爱；爽点在“有人撑腰”，难点在“为什么值得”。",
    markers: ["多人护", "犯错有人兜", "被偏爱也有压力"],
    craft: ["写偏爱的原因", "让团宠失去一次"],
    pitfalls: ["无脑宠", "配角工具人"],
    incompatible: ["独狼"],
    synergies: ["自来熟", "护短"],
  },
};

const dimKeys = Object.keys(DIMENSIONS);
const all = [];
const idByLabel = new Map();

for (const dimension of dimKeys) {
  const labels = LISTS[dimension];
  const meta = DIMENSIONS[dimension];
  labels.forEach((label, index) => {
    const id = `${dimension}.${String(index + 1).padStart(2, "0")}`;
    idByLabel.set(label, id);
    all.push({
      id,
      label,
      aliases: [],
      dimension,
      summary: meta.summary(label),
      markers: meta.markers(label),
      craft: meta.craft(label),
      pitfalls: meta.pitfalls(label),
      incompatible: [],
      synergies: [],
      archetypes: [],
      source: "builtin",
      version: 1,
    });
  });
}

for (const tag of all) {
  const detail = DETAILS[tag.label];
  if (!detail) continue;
  Object.assign(tag, {
    aliases: detail.aliases || [],
    summary: detail.summary || tag.summary,
    markers: detail.markers || tag.markers,
    craft: detail.craft || tag.craft,
    pitfalls: detail.pitfalls || tag.pitfalls,
    incompatible: (detail.incompatible || []).map((label) => idByLabel.get(label)).filter(Boolean),
    synergies: (detail.synergies || []).map((label) => idByLabel.get(label)).filter(Boolean),
    archetypes: detail.archetypes || [],
  });
}

const counts = {};
for (const tag of all) counts[tag.dimension] = (counts[tag.dimension] || 0) + 1;
const expected = { temperament: 28, moral: 24, motivation: 26, action: 30, social: 28, emotion: 28, stress: 20, flaw: 30, speech: 30, arc: 20, archetype: 40 };
for (const [key, value] of Object.entries(expected)) {
  if (counts[key] !== value) throw new Error(`dimension ${key}: expected ${value}, got ${counts[key]}`);
}
if (all.length !== 304) throw new Error(`expected 304 tags, got ${all.length}`);
const ids = new Set();
for (const tag of all) {
  if (ids.has(tag.id)) throw new Error(`duplicate id ${tag.id}`);
  ids.add(tag.id);
  if (!tag.summary || !tag.markers.length || !tag.craft.length || !tag.pitfalls.length) {
    throw new Error(`tag ${tag.label} missing required fields`);
  }
}

const out = {
  schemaVersion: 1,
  packId: "builtin-zh-core",
  name: "内置·中文人设标签核心包",
  version: 1,
  license: "MIT",
  tags: all,
};
const target = path.join(process.cwd(), "data", "tags", "zh-core.json");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, `${JSON.stringify(out, null, 2)}\n`, "utf8");
console.log(`wrote ${all.length} tags to ${target}`, counts);
