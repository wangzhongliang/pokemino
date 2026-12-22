/* =====================================================================
   Pokémino 宝可梦拼拼乐 · 数据层
   参考 Catomino 的"软乎乎拼图 + 每个角色都有脾气"设计
   ===================================================================== */

/* ---------- 属性 ---------- */
/* friendly: 做邻居会加分(合拍)  fiery: 做邻居会冒火花(相克) */
const TYPE_META = {
  normal:   { cn: "一般", c: "#a8a878", friendly: ["fairy", "fighting"], fiery: [] },
  fire:     { cn: "火",   c: "#f0803c", friendly: ["flying", "steel", "dragon"], fiery: ["grass", "bug", "ice"] },
  water:    { cn: "水",   c: "#6890f0", friendly: ["ground", "rock", "ice"], fiery: ["fire", "dragon"] },
  grass:    { cn: "草",   c: "#78c850", friendly: ["ground", "rock"], fiery: ["fire", "bug", "flying", "poison"] },
  electric: { cn: "电",   c: "#f8c830", friendly: ["water", "flying", "steel"], fiery: ["grass", "ground"] },
  ice:      { cn: "冰",   c: "#98d8d8", friendly: ["ground", "rock"], fiery: ["fire", "grass", "steel"] },
  fighting: { cn: "格斗", c: "#c03028", friendly: ["normal", "ice"], fiery: ["rock", "fairy", "flying", "psychic"] },
  poison:   { cn: "毒",   c: "#a040a0", friendly: ["ghost", "dark"], fiery: ["grass", "fairy", "steel"] },
  ground:   { cn: "地面", c: "#e0b850", friendly: ["fire", "rock", "poison", "steel"], fiery: ["water", "grass"] },
  flying:   { cn: "飞行", c: "#a890f0", friendly: ["normal", "bug"], fiery: ["rock", "electric", "ice"] },
  psychic:  { cn: "超能", c: "#f85888", friendly: ["fighting", "poison"], fiery: ["ghost", "bug", "dark"] },
  bug:      { cn: "虫",   c: "#a8b820", friendly: ["grass", "ground"], fiery: ["fire", "flying", "fighting", "rock"] },
  rock:     { cn: "岩石", c: "#b8a038", friendly: ["fire", "ice"], fiery: ["water", "grass", "fighting", "ground"] },
  ghost:    { cn: "幽灵", c: "#705898", friendly: ["dark", "poison"], fiery: ["psychic", "normal"] },
  dragon:   { cn: "龙",   c: "#7058f8", friendly: ["water", "fire"], fiery: ["ice", "fairy"] },
  dark:     { cn: "恶",   c: "#705848", friendly: ["ghost", "poison"], fiery: ["fighting", "bug", "fairy"] },
  steel:    { cn: "钢",   c: "#b8b8d0", friendly: ["ice", "rock"], fiery: ["fire", "fighting", "ground"] },
  fairy:    { cn: "妖精", c: "#ee99ac", friendly: ["normal", "grass"], fiery: ["poison", "steel", "fire"] }
};

/* ---------- 属性算分（2026-12-19 改版：性格系统退役）----------
   普通玩家看不懂"脾气要求"，算分改为纯属性克制：
   harm   每个合拍邻居加分（同属性或 friendly 相生）
   clash  每个相克邻居扣分（fiery 相克）
   field  场地属性宝可梦落场加成（见 THEME_FIELD）
   chain  合拍连通链奖励：chainMin 只以上连成一片，每只 chainEach 分 */
const SC = { harm: 10, clash: 14, field: 15, chainMin: 3, chainEach: 20 };

/* 场地：地垫主题 → 场地属性，放对应属性宝可梦有场地加成 */
const THEME_FIELD = {
  meadow: "grass", aqua: "water", volt: "electric", ember: "fire",
  night: "ghost", stone: "rock", bloom: "fairy", dojo: "fighting",
  cave: "dragon", relic: "psychic", poke: "normal"
};

/* ---------- 拼图形状（cells[0] 永远是头，坐标为 [x,y]）---------- */
const SHAPES = {
  sq:   [[0, 0], [1, 0], [0, 1], [1, 1]],
  L4:   [[0, 0], [0, 1], [1, 1], [2, 1]],
  L4v:  [[0, 0], [0, 1], [0, 2], [1, 2]],
  T4:   [[0, 0], [1, 0], [2, 0], [1, 1]],
  I4:   [[0, 0], [0, 1], [0, 2], [0, 3]],
  L4i:  [[1, 0], [0, 0], [1, 1], [1, 2]],
  S4:   [[0, 0], [1, 0], [1, 1], [2, 1]]
};
/* ---------- 体型：形状统一成 4 格之后，“大不大”改由宝可梦自己的体型决定 ----------
   xl = 巨无霸：落子额外 +14 分，且会让「高冷」的家伙躲着走                       */
const BULK_CN = { s: "小小只", m: "中型", l: "大块", xl: "巨无霸" };
const BULK_XL = [95, 130, 131, 143, 249, 250];
const BULK_S  = [74, 92, 100, 116, 172, 173, 187, 200, 211, 218, 54];
function bulkOf(sp) {
  if (!sp) return "m";
  if (BULK_XL.indexOf(sp.id) >= 0) return "xl";
  if (BULK_S.indexOf(sp.id) >= 0) return "s";
  return sp.types.indexOf("rock") >= 0 || sp.types.indexOf("steel") >= 0 || sp.types.indexOf("fighting") >= 0 ? "l" : "m";
}

/* ---------- 宝可梦图鉴（各有一套脾气）---------- */
/* temp: 性格(已退役，仅存档保留)  shape: 形状  c1/c2: 身体配色  cry: [基频, 波形, 音符数] */
const SPECIES = [
  { id: 1,   cn: "妙蛙种子", en: "Bulbasaur", types: ["grass", "poison"], temp: ["calm"],       shape: "sq",   c1: "#7ac74c", c2: "#a8e0a0", cry: [420, "sine", 3] },
  { id: 4,   cn: "小火龙",   en: "Charmander", types: ["fire"],           temp: ["curious"],    shape: "L4v",    c1: "#f28f3b", c2: "#f7d9a8", cry: [560, "square", 2] },
  { id: 7,   cn: "杰尼龟",   en: "Squirtle",   types: ["water"],          temp: ["timid"],      shape: "L4",   c1: "#6cb8f0", c2: "#f0d9a8", cry: [480, "triangle", 2] },
  { id: 25,  cn: "皮卡丘",   en: "Pikachu",    types: ["electric"],       temp: ["noisy"],      shape: "L4",    c1: "#f7d51d", c2: "#a8763a", cry: [720, "square", 3] },
  { id: 35,  cn: "皮皮",     en: "Clefairy",   types: ["fairy"],          temp: ["clingy"],     shape: "sq",    c1: "#f7c3d8", c2: "#f9e6ef", cry: [880, "sine", 4] },
  { id: 39,  cn: "胖丁",     en: "Jigglypuff", types: ["fairy", "normal"],temp: ["noisy"],      shape: "sq",    c1: "#f4a7bb", c2: "#f8dbe6", cry: [640, "sine", 5] },
  { id: 54,  cn: "可达鸭",   en: "Psyduck",    types: ["water"],          temp: ["timid"],      shape: "S4",   c1: "#f6e07a", c2: "#f2b04a", cry: [400, "square", 2] },
  { id: 58,  cn: "卡蒂狗",   en: "Growlithe",  types: ["fire"],           temp: ["brawler"],    shape: "L4",    c1: "#f0954a", c2: "#f7e0b0", cry: [380, "sawtooth", 2] },
  { id: 66,  cn: "腕力",     en: "Machop",     types: ["fighting"],       temp: ["brawler"],    shape: "T4",   c1: "#b0bfae", c2: "#8a9a86", cry: [300, "square", 1] },
  { id: 69,  cn: "喇叭芽",   en: "Bellsprout", types: ["grass", "poison"],temp: ["glutton"],    shape: "I4",   c1: "#a8d060", c2: "#f0a8b8", cry: [600, "triangle", 3] },
  { id: 74,  cn: "小拳石",   en: "Geodude",    types: ["rock", "ground"], temp: ["aloof"],      shape: "L4",   c1: "#a08a6a", c2: "#7a6a52", cry: [220, "square", 1] },
  { id: 77,  cn: "小火马",   en: "Ponyta",     types: ["fire"],           temp: ["noisy"],      shape: "L4",    c1: "#f2f2f2", c2: "#f08030", cry: [660, "sawtooth", 3] },
  { id: 79,  cn: "呆呆兽",   en: "Slowpoke",   types: ["water", "psychic"], temp: ["sleepy"],   shape: "sq",    c1: "#f0a8b8", c2: "#f7d0d8", cry: [320, "sine", 1] },
  { id: 92,  cn: "鬼斯",     en: "Gastly",     types: ["ghost", "poison"],temp: ["curious"],    shape: "sq",   c1: "#5a4a7a", c2: "#2c2440", cry: [260, "sawtooth", 4] },
  { id: 95,  cn: "大岩蛇",   en: "Onix",       types: ["rock", "ground"], temp: ["grumpy"],     shape: "I4",    c1: "#9aa8b8", c2: "#6a7a8a", cry: [180, "square", 2] },
  { id: 100, cn: "霹雳电球", en: "Voltorb",    types: ["electric"],       temp: ["showoff"],    shape: "sq",   c1: "#d84a4a", c2: "#f0e8e0", cry: [820, "square", 2] },
  { id: 104, cn: "卡拉卡拉", en: "Cubone",     types: ["ground"],         temp: ["grumpy"],     shape: "S4",   c1: "#c9b48a", c2: "#f0eade", cry: [340, "triangle", 2] },
  { id: 113, cn: "吉利蛋",   en: "Chansey",    types: ["normal"],         temp: ["clingy","neat"], shape: "sq",   c1: "#f0a8b8", c2: "#f7e0a0", cry: [760, "sine", 3] },
  { id: 114, cn: "蔓藤怪",   en: "Tangela",    types: ["grass"],          temp: ["glutton"],    shape: "sq",    c1: "#4aa84a", c2: "#3a7f3a", cry: [500, "triangle", 3] },
  { id: 116, cn: "墨海马",   en: "Horsea",     types: ["water"],          temp: ["timid"],      shape: "L4i",   c1: "#5aa8e0", c2: "#f0d8a8", cry: [640, "sine", 2] },
  { id: 125, cn: "电击兽",   en: "Electabuzz", types: ["electric"],       temp: ["noisy"],      shape: "T4",    c1: "#f2c94c", c2: "#4a4a5a", cry: [780, "square", 3] },
  { id: 126, cn: "鸭嘴火兽", en: "Magmar",     types: ["fire"],           temp: ["grumpy"],     shape: "T4",    c1: "#e05a3a", c2: "#f0a04a", cry: [300, "sawtooth", 2] },
  { id: 129, cn: "鲤鱼王",   en: "Magikarp",   types: ["water"],          temp: ["timid"],      shape: "sq",   c1: "#e06a3a", c2: "#f0c04a", cry: [420, "sine", 1] },
  { id: 130, cn: "暴鲤龙",   en: "Gyarados",   types: ["water", "dragon"],temp: ["grumpy"],     shape: "I4",    c1: "#3a8ad0", c2: "#f0e0a0", cry: [200, "sawtooth", 2] },
  { id: 131, cn: "拉普拉斯", en: "Lapras",     types: ["water", "ice"],   temp: ["calm"],       shape: "L4",  c1: "#3a9ad0", c2: "#f0e0a0", cry: [440, "sine", 4] },
  { id: 132, cn: "百变怪",   en: "Ditto",      types: ["normal"],         temp: ["curious"],    shape: "sq",    c1: "#c878b8", c2: "#e0a8d0", cry: [500, "sine", 3] },
  { id: 133, cn: "伊布",     en: "Eevee",      types: ["normal"],         temp: ["clingy"],     shape: "L4",   c1: "#c8a06a", c2: "#f0e0c0", cry: [680, "triangle", 3] },
  { id: 137, cn: "多边兽",   en: "Porygon",    types: ["normal"],         temp: ["aloof"],      shape: "S4",   c1: "#e08ac8", c2: "#f0e060", cry: [580, "square", 2] },
  { id: 143, cn: "卡比兽",   en: "Snorlax",    types: ["normal"],         temp: ["sleepy"],     shape: "sq",  c1: "#3a5a6a", c2: "#e8d8a8", cry: [140, "sine", 1] },
  { id: 147, cn: "迷你龙",   en: "Dratini",    types: ["dragon"],         temp: ["timid"],      shape: "I4",    c1: "#6ab8e8", c2: "#f0e0a8", cry: [700, "sine", 3] },
  { id: 152, cn: "菊草叶",   en: "Chikorita",  types: ["grass"],          temp: ["calm"],       shape: "S4",   c1: "#7ac74c", c2: "#a8e0a0", cry: [540, "sine", 3] },
  { id: 155, cn: "火球鼠",   en: "Cyndaquil",  types: ["fire"],           temp: ["sleepy"],     shape: "S4",   c1: "#d8a878", c2: "#f0a030", cry: [480, "triangle", 2] },
  { id: 158, cn: "小锯鳄",   en: "Totodile",   types: ["water"],          temp: ["brawler"],    shape: "L4",   c1: "#4aa0e0", c2: "#f0e0a0", cry: [420, "square", 2] },
  { id: 164, cn: "猫头夜鹰", en: "Noctowl",    types: ["flying", "normal"],temp: ["aloof"],     shape: "T4",   c1: "#c8a86a", c2: "#f0e8d0", cry: [380, "triangle", 2] },
  { id: 172, cn: "皮丘",     en: "Pichu",      types: ["electric"],       temp: ["timid"],      shape: "T4",   c1: "#f7e04a", c2: "#a8763a", cry: [860, "square", 2] },
  { id: 173, cn: "皮宝宝",   en: "Cleffa",     types: ["fairy"],          temp: ["sleepy"],     shape: "sq",   c1: "#f7d0e0", c2: "#f9eef5", cry: [940, "sine", 3] },
  { id: 183, cn: "玛力露",   en: "Marill",     types: ["water"],          temp: ["calm","neat"], shape: "sq",   c1: "#4aa8e0", c2: "#f0f4f8", cry: [720, "sine", 3] },
  { id: 185, cn: "树才怪",   en: "Sudowoodo",  types: ["rock"],           temp: ["showoff"],    shape: "T4",   c1: "#b8604a", c2: "#d88a6a", cry: [340, "square", 2] },
  { id: 187, cn: "毽子草",   en: "Hoppip",     types: ["grass", "flying"],temp: ["curious"],    shape: "T4",   c1: "#8ad868", c2: "#f0a8c0", cry: [880, "sine", 4] },
  { id: 194, cn: "乌波",     en: "Wooper",     types: ["water", "ground"],temp: ["sleepy"],     shape: "T4",   c1: "#a8c8e0", c2: "#f0b8b8", cry: [360, "triangle", 1] },
  { id: 195, cn: "沼王",     en: "Quagsire",   types: ["water", "ground"],temp: ["sleepy"],     shape: "sq",    c1: "#7ab0d0", c2: "#a8d8e8", cry: [260, "sine", 1] },
  { id: 198, cn: "黑暗鸦",   en: "Murkrow",    types: ["dark", "flying"], temp: ["grumpy"],     shape: "T4",   c1: "#3a3a4a", c2: "#6a6a7a", cry: [440, "sawtooth", 3] },
  { id: 200, cn: "梦妖",     en: "Misdreavus", types: ["ghost"],          temp: ["aloof"],      shape: "T4",   c1: "#8a7ac8", c2: "#f0e8a8", cry: [620, "sawtooth", 4] },
  { id: 202, cn: "果然翁",   en: "Wobbuffet",  types: ["psychic"],        temp: ["clingy"],     shape: "sq",    c1: "#b06ac8", c2: "#f0e8f8", cry: [300, "square", 2] },
  { id: 206, cn: "土龙弟弟", en: "Dunsparce",  types: ["normal"],         temp: ["curious"],    shape: "I4",    c1: "#e8c8a0", c2: "#d8a878", cry: [460, "triangle", 3] },
  { id: 211, cn: "千针鱼",   en: "Qwilfish",   types: ["water", "poison"],temp: ["grumpy"],     shape: "sq",   c1: "#9ab84a", c2: "#e8e8d8", cry: [380, "sawtooth", 2] },
  { id: 212, cn: "巨钳螳螂", en: "Scizor",     types: ["bug", "steel"],   temp: ["brawler"],    shape: "T4",   c1: "#c04a3a", c2: "#6a8a3a", cry: [520, "square", 2] },
  { id: 218, cn: "熔岩虫",   en: "Slugma",     types: ["fire"],           temp: ["grumpy"],     shape: "L4",   c1: "#e0703a", c2: "#f0a05a", cry: [280, "sawtooth", 2] },
  { id: 220, cn: "小山猪",   en: "Swinub",     types: ["ice", "ground"],  temp: ["glutton"],    shape: "sq",   c1: "#a87a5a", c2: "#f0e0d0", cry: [400, "square", 2] },
  { id: 249, cn: "洛奇亚",   en: "Lugia",      types: ["flying", "water"],temp: ["aloof"],      shape: "T4",  c1: "#b8d0e0", c2: "#f0d84a", cry: [520, "sine", 4] },
  { id: 250, cn: "凤王",     en: "Ho-Oh",      types: ["fire", "flying"], temp: ["showoff"],    shape: "T4",    c1: "#e06a4a", c2: "#f0c84a", cry: [660, "sine", 5] }
];
const BY_ID = {}; SPECIES.forEach(s => BY_ID[s.id] = s);

/* ---------- 已有 24 张积木图：各自当初是按哪个形状画的 ----------
   形状表精简成 4 格五连骨牌后，只有形状没变的才启用积木皮肤，其余自动回落软胶皮肤；
   按新形状重画之后，把对应的值改成新形状就自动生效。                        */
const BLOCK_ART = {
  1: "sq",
  7: "L4",
  4: "L4v",
  25: "L4",
  58: "L4",
  77: "L4",
  131: "L4",
  133: "L4",
  158: "L4",
  218: "L4",
  35: "sq",
  39: "sq",
  92: "sq",
  100: "sq",
  113: "sq",
  129: "sq",
  79: "sq",
  114: "sq",
  132: "sq",
  143: "sq",
  173: "sq",
  183: "sq",
  195: "sq",
  202: "sq",
  211: "sq",
  220: "sq",
  66: "T4",
  69: "I4",
  95: "I4",
  116: "L4i",
  130: "I4",
  147: "I4",
  206: "I4",
  74: "L4",
  125: "T4",
  126: "T4",
  164: "T4",
  172: "T4",
  187: "T4",
  200: "T4",
  212: "T4",
  185: "T4",
  198: "T4",
  249: "T4",
  250: "T4",
  54: "S4",
  152: "S4",
  104: "S4",
  155: "S4",
  137: "S4",
  194: "T4",

};

/* ---------- 积木动画 sprite sheet（第二档：图生视频 → sprite sheet） ----------
   BLOCK_ANIM[id] 存在且静态积木皮肤启用时，用 assets/blocks_anim/<name>.webp 的
   网格帧播放 idle 动效；帧画布 fw×fh = 形状格数×96px，与静态图 contain 落位一致。
   由 tools/vid2sheet.py 产出，meta JSON 同目录留档（游戏读这里，不走 fetch）。 */
const BLOCK_ANIM = {
  100: { name: "100_Voltorb", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  79: { name: "79_Slowpoke", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  39: { name: "39_Jigglypuff", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  92: { name: "92_Gastly", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  1: { name: "1_Bulbasaur", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  4: { name: "4_Charmander", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 288 },
  7: { name: "7_Squirtle", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  143: { name: "143_Snorlax", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  25: { name: "25_Pikachu", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  133: { name: "133_Eevee", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  58: { name: "58_Growlithe", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  74: { name: "74_Geodude", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  77: { name: "77_Ponyta", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  158: { name: "158_Totodile", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  218: { name: "218_Slugma", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  129: { name: "129_Magikarp", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  132: { name: "132_Ditto", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  183: { name: "183_Marill", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  195: { name: "195_Quagsire", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  202: { name: "202_Wobbuffet", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  173: { name: "173_Cleffa", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  211: { name: "211_Qwilfish", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  220: { name: "220_Swinub", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  113: { name: "113_Chansey", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  35: { name: "35_Clefairy", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  125: { name: "125_Electabuzz", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  126: { name: "126_Magmar", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  114: { name: "114_Tangela", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 192 },
  131: { name: "131_Lapras", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  172: { name: "172_Pichu", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  194: { name: "194_Wooper", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  198: { name: "198_Murkrow", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  200: { name: "200_Misdreavus", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  212: { name: "212_Scizor", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  249: { name: "249_Lugia", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  250: { name: "250_HoOh", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  69: { name: "69_Bellsprout", cols: 6, rows: 6, frames: 36, fps: 8, fw: 96, fh: 384 },
  95: { name: "95_Onix", cols: 6, rows: 6, frames: 36, fps: 8, fw: 96, fh: 384 },
  130: { name: "130_Gyarados", cols: 6, rows: 6, frames: 36, fps: 8, fw: 96, fh: 384 },
  116: { name: "116_Horsea", cols: 6, rows: 6, frames: 36, fps: 8, fw: 192, fh: 288 },
  206: { name: "206_Dunsparce", cols: 6, rows: 6, frames: 36, fps: 8, fw: 96, fh: 384 },
  54: { name: "54_Psyduck", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  104: { name: "104_Cubone", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  137: { name: "137_Porygon", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  152: { name: "152_Chikorita", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  155: { name: "155_Cyndaquil", cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },  187: { name: "187_Hoppip",     cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  164: { name: "164_Noctowl",    cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  185: { name: "185_Sudowoodo",  cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  66:  { name: "66_Machop",     cols: 6, rows: 6, frames: 36, fps: 8, fw: 288, fh: 192 },
  147: { name: "147_Dratini",  cols: 6, rows: 6, frames: 36, fps: 8, fw: 96,  fh: 384 },

};

/* ---------- 地垫主题 ---------- */
const THEMES = {
  poke:   { mat: "#f0787e", mat2: "#fff4ec", edge: "#c8565e", glow: "#ffd8b0", sky: ["#ffd9a8", "#f7b98a"] },
  meadow: { mat: "#7cc46a", mat2: "#f2fbe4", edge: "#4e9a48", glow: "#eaffc0", sky: ["#cdeea8", "#8ecf7a"] },
  aqua:   { mat: "#5aaede", mat2: "#eaf7ff", edge: "#3582b4", glow: "#c8f0ff", sky: ["#bfe6f5", "#7fc4e8"] },
  volt:   { mat: "#f2c94c", mat2: "#fffbe8", edge: "#c79a1e", glow: "#fff3b0", sky: ["#ffe9a0", "#f5c96a"] },
  ember:  { mat: "#ef8050", mat2: "#fff0e6", edge: "#c0512c", glow: "#ffc890", sky: ["#ffcfa0", "#e88a60"] },
  night:  { mat: "#7f74b8", mat2: "#efeaff", edge: "#5a4f94", glow: "#d0c0ff", sky: ["#9c92d8", "#5f5590"] },
  stone:  { mat: "#b09a78", mat2: "#f7efe2", edge: "#806a4e", glow: "#ffe4b8", sky: ["#e0cfae", "#b09a78"] },
  bloom:  { mat: "#f0a0c0", mat2: "#fff0f6", edge: "#c76a90", glow: "#ffd8ec", sky: ["#ffd0e4", "#f0a8c8"] },
  dojo:   { mat: "#d8745a", mat2: "#fff2e8", edge: "#a44a34", glow: "#ffd0a0", sky: ["#f0c8a8", "#d08a6a"] },
  cave:   { mat: "#6a8fae", mat2: "#e8f2fa", edge: "#456a86", glow: "#b8e8ff", sky: ["#a8c8e0", "#6a8fae"] },
  relic:  { mat: "#c8a85a", mat2: "#fff8e6", edge: "#96792e", glow: "#ffeaa8", sky: ["#f0dca8", "#c8a85a"] }
};

/* ---------- 关卡 ---------- */
const byTypes = (...t) => SPECIES.filter(s => s.types.some(x => t.includes(x))).map(s => s.id);
const byShapeMax = (ids) => ids;   /* 形状只剩 4 格一种规格，不再按格数筛 */

const LEVELS = [
  { name: "真新镇草坪", sub: "先认识一下大家", w: 6, h: 6, theme: "meadow", target: 250, mod: "gentle",
    pool: [1, 4, 7, 25, 152, 155, 158, 172, 173, 187, 74, 100, 218, 132, 183, 129] },
  { name: "呆呆池畔", sub: "水系在这里如鱼得水", w: 7, h: 7, theme: "aqua", target: 420,
    pool: byShapeMax(byTypes("water")) },
  { name: "叮叮发电所", sub: "电系可享受场地加成", w: 7, h: 7, theme: "volt", target: 600,
    pool: byShapeMax(byTypes("electric", "normal")) },
  { name: "草叶丛林", sub: "草和虫系特别合拍", w: 8, h: 7, theme: "meadow", target: 800,
    pool: byTypes("grass", "bug", "poison") },
  { name: "火爆厨房", sub: "火系小心被水泼", w: 8, h: 7, theme: "ember", target: 1000, mod: "grumpyAge",
    pool: byTypes("fire", "fighting") },
  { name: "幽暗森林夜话", sub: "幽灵系最爱这种昏暗气氛", w: 8, h: 8, theme: "night", target: 1250,
    pool: byTypes("ghost", "dark", "psychic", "flying") },
  { name: "岩石山道", sub: "岩系喜欢这坚实的山道", w: 8, h: 8, theme: "stone", target: 1500, mod: "grumpyAge",
    pool: byTypes("rock", "ground", "steel") },
  { name: "妖精花园", sub: "妖精系点亮整座花园", w: 9, h: 8, theme: "bloom", target: 1750,
    pool: byTypes("fairy", "normal", "grass") },
  { name: "格斗道场", sub: "格斗系天天在这里特训", w: 9, h: 8, theme: "dojo", target: 2000, mod: "harmonyPact",
    pool: byTypes("fighting", "bug", "steel", "rock") },
  { name: "龙之秘洞", sub: "大块头需要大空间", w: 9, h: 8, theme: "cave", target: 2300, mod: "harmonyPact",
    pool: byTypes("dragon", "water", "ice", "flying") },
  { name: "神兽祭坛", sub: "全是巨型选手", w: 9, h: 9, theme: "relic", target: 2600, mod: "grumpyAge",
    pool: [131, 143, 249, 250, 130, 95, 114, 58, 77, 125, 126, 39, 35, 133] },
  { name: "大师混合赛", sub: "全部宝可梦都来了", w: 9, h: 9, theme: "poke", target: 3200, mod: "grumpyAge",
    pool: SPECIES.map(s => s.id) }
];
LEVELS.forEach((l, i) => { l.id = i + 1; l.stars = [l.target, Math.round(l.target * 1.6), Math.round(l.target * 2.2)]; });

const ENDLESS = { id: 0, name: "无尽模式", sub: "放不下的那一刻结束", w: 9, h: 9, theme: "poke", target: 0, pool: SPECIES.map(s => s.id), endless: true };

const MODS = {
  gentle: { name: "和平条约", desc: "属性相克扣分减半", icon: "🕊️" },
  grumpyAge: { name: "激突时代", desc: "相克扣分 ×1.5，合拍加成 ×1.3", icon: "🔥" },
  harmonyPact: { name: "共鸣公约", desc: "合拍加成 ×2", icon: "📜" }
};
const MOODS = [
  { key: "happy", cn: "超开心", emoji: "😻", c: "#5fbf6a" },
  { key: "ok", cn: "还行", emoji: "🙂", c: "#8aa06a" },
  { key: "annoyed", cn: "有点不爽", emoji: "😾", c: "#e0a03a" },
  { key: "furious", cn: "炸毛了", emoji: "💢", c: "#e04a3a" }
];
