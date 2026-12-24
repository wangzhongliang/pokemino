/* =====================================================================
   Pokémino 宝可梦拼拼乐
   玩法参考 Catomino：把软乎乎的宝可梦像拼图一样塞进地垫，
   每只都有自己的脾气和"严格要求"，不合拍就会炸毛。
   ===================================================================== */

/* ---------------- 小工具 ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function mulberry32(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hexRGB(hex) { const h = hex.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function shade(hex, amt) { const [r, g, b] = hexRGB(hex).map(v => clamp(Math.round(v + amt), 0, 255)); return `rgb(${r},${g},${b})`; }
function rgba(hex, a) { const [r, g, b] = hexRGB(hex); return `rgba(${r},${g},${b},${a})`; }
const fmt = n => Math.round(n).toLocaleString("en-US");
/* i18n 快捷方式（js/i18n.js） */
const T = I18N.T, TN = I18N.TN, spName = I18N.spName, bulkName = I18N.bulkName, moodName = I18N.moodName, levelName = I18N.levelName, levelSub = I18N.levelSub;

/* ---------------- 形状 ---------------- */
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function normCells(cells) {
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(c => [c[0] - mx, c[1] - my]);
}
function rotCells(cells) { const my = Math.max(...cells.map(c => c[1])); return normCells(cells.map(c => [my - c[1], c[0]])); }
function flipCells(cells) { const mx = Math.max(...cells.map(c => c[0])); return normCells(cells.map(c => [mx - c[0], c[1]])); }
function bbox(cells) {
  const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1;
  return { w, h };
}

/* 软乎乎轮廓：把拼图格并成一个圆滑 blob（凸角和凹角都用二次曲线过渡） */
function blobPath(ctx, cells, cell, r, ox = 0, oy = 0) {
  const set = new Set(cells.map(c => c[0] + "," + c[1]));
  const edges = [];
  for (const [x, y] of cells) {
    if (!set.has(x + "," + (y - 1))) edges.push([[x, y], [x + 1, y]]);            // 上
    if (!set.has((x + 1) + "," + y)) edges.push([[x + 1, y], [x + 1, y + 1]]);    // 右
    if (!set.has(x + "," + (y + 1))) edges.push([[x + 1, y + 1], [x, y + 1]]);    // 下
    if (!set.has((x - 1) + "," + y)) edges.push([[x, y + 1], [x, y]]);            // 左
  }
  const start = new Map();
  edges.forEach((e, i) => start.set(e[0][0] + "," + e[0][1], i));
  const used = new Array(edges.length).fill(false);
  ctx.beginPath();
  for (let s = 0; s < edges.length; s++) {
    if (used[s]) continue;
    const loop = [];
    let cur = s;
    while (!used[cur]) {
      used[cur] = true;
      loop.push(cur);
      const end = edges[cur][1];
      cur = start.get(end[0] + "," + end[1]);
      if (cur === undefined || used[cur]) break;
    }
    if (loop.length < 3) continue;
    const P = loop.map(i => {
      const c = edges[i][0];
      return { x: ox + c[0] * cell, y: oy + c[1] * cell };
    });
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const p = P[i], prev = P[(i - 1 + n) % n], next = P[(i + 1) % n];
      let dx1 = p.x - prev.x, dy1 = p.y - prev.y, dx2 = next.x - p.x, dy2 = next.y - p.y;
      const L1 = Math.hypot(dx1, dy1) || 1, L2 = Math.hypot(dx2, dy2) || 1;
      const rr = Math.min(r, L1 / 2, L2 / 2);
      const ax = p.x - dx1 / L1 * rr, ay = p.y - dy1 / L1 * rr;
      const bx = p.x + dx2 / L2 * rr, by = p.y + dy2 / L2 * rr;
      if (i === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay);
      ctx.quadraticCurveTo(p.x, p.y, bx, by);
    }
    ctx.closePath();
  }
}

/* ---------------- 积木皮肤：每只宝可梦本身就是一块 polyomino 玩具 ---------------- */
/* 全部 51 只都有积木皮肤（见 data.js 的 BLOCK_ART），轮廓恰好填住各自的形状。 */
/* 剪影缓存分辨率：阴影/怒气光/选中光都是模糊色块、没有高频细节，
   按 30% 分辨率存储、绘制时放大回去肉眼无差，内存降到约 1/11（实测同局面 120MB → ~11MB）。 */
const SIL_S = 0.3;
/* 剪影缓存上限：超出时淘汰最旧的（Map 迭代序=插入序），防长局无限增长 */
function silTrim(cache) {
  if (cache.size <= 1500) return;
  let n = cache.size - 1200;
  for (const k of cache.keys()) { if (n-- <= 0) break; cache.delete(k); }
}

const Blocks = {
  map: new Map(), missing: new Set(),
  has(id) { const sp = BY_ID[id]; return !!sp && BLOCK_ART[id] === sp.shape; },
  get(id) {
    if (!this.has(id)) return null;
    if (this.map.has(id) || this.missing.has(id)) return this.map.get(id);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => { this.map.set(id, img); G.dirty = true; };
    img.onerror = () => { this.missing.add(id); this.map.delete(id); G.dirty = true; };
    img.src = `assets/blocks/${id}_${BY_ID[id].en}.webp`;
    this.map.set(id, img);
    return img;
  },
  ready(id) {
    const img = this.get(id);
    return img && img.complete && img.naturalWidth > 0 && !this.missing.has(id) ? img : null;
  },
  srcFor(sp) { return `assets/blocks/${sp.id}_${sp.en}.webp`; },
  /* 积木美术的"本体剪影"：按图自己的 alpha 模糊后染色，缓存起来。
     积木模式不再画 footprint 轮廓，所有需要形状的地方（阴影/怒气光/选中光）都改用这个。 */
  silCache: new Map(),
  sil(id, img, color, blurFrac) {
    const key = id + "|" + color + "|" + blurFrac;
    let e = this.silCache.get(key);
    if (e) return e;
    const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
    const b = Math.max(2, Math.round(iw * blurFrac)), pad = b * 3, s = SIL_S;
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round((iw + pad * 2) * s));
    cv.height = Math.max(1, Math.round((ih + pad * 2) * s));
    const c2 = cv.getContext("2d");
    c2.imageSmoothingEnabled = true; c2.imageSmoothingQuality = "high";
    c2.filter = "blur(" + (b * s).toFixed(2) + "px)";
    c2.drawImage(img, pad * s, pad * s, iw * s, ih * s);
    c2.filter = "none";
    c2.globalCompositeOperation = "source-in";
    c2.fillStyle = color; c2.fillRect(0, 0, cv.width, cv.height);
    e = { canvas: cv, pad, iw, ih, s };
    this.silCache.set(key, e);
    silTrim(this.silCache);
    return e;
  }
};

/* 预热预载：积木皮肤是按需加载，线上（github.io 较慢）首次出现的宝可梦会先显示
   数秒纯色占位才跳出形状。开局后在后台以低并发把全部静态皮肤（51 张共约 1.6MB）
   预载掉，当前队列优先；加载完后首次出现基本即时有形状。
   动画 sprite sheet（单张 300-575KB）不预载——动画加载期间有静态图兜底，观感无差。 */
function warmBlocks() {
  const order = [];
  for (const p of G.queue) if (p && p.sp) order.push(p.sp.id);
  for (const id in BLOCK_ART) { const n = +id; if (!order.includes(n)) order.push(n); }
  let i = 0, active = 0;
  const pump = () => {
    while (i < order.length && active < 3) {
      const id = order[i++];
      if (!Blocks.has(id)) continue;
      const img = Blocks.get(id);
      if (!img || img.complete) continue; // 已缓存/已失败的不占并发名额
      active++;
      const done = () => { active--; pump(); };
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    }
  };
  pump();
}

/* ---------------- 积木动画 sprite sheet（第二档：图生视频 → sprite sheet） ----------------
   BLOCK_ANIM（data.js）配置谁有 idle 动画；帧画布 fw×fh 与形状格数成比例，
   drawBlockBody 用和静态图相同的 contain 逻辑画当前帧子矩形，占格不变。
   加载失败静默回落静态皮肤，不影响游戏。 */
const BlockAnim = {
  map: new Map(), missing: new Set(),
  cfg(id) { return (typeof BLOCK_ANIM !== "undefined" && BLOCK_ANIM[id]) || null; },
  get(id) {
    const cfg = this.cfg(id);
    if (!cfg) return null;
    if (this.map.has(id) || this.missing.has(id)) return this.map.get(id) || null;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => { this.map.set(id, { img, cfg }); G.dirty = true; };
    img.onerror = () => { this.missing.add(id); this.map.delete(id); G.dirty = true; };
    img.src = `assets/blocks_anim/${cfg.name}.webp`;
    this.map.set(id, null); // 占位，避免重复请求
    return null;
  },
  /* 当前动画帧（G.t 驱动）；无动画/未加载返回 null → 调用方回落静态图 */
  frame(id) {
    const e = this.get(id);
    if (!e || !e.img.complete || !e.img.naturalWidth) return null;
    const c = e.cfg;
    const fi = Math.floor(G.t * c.fps) % c.frames;
    return { img: e.img, sx: (fi % c.cols) * c.fw, sy: Math.floor(fi / c.cols) * c.fh, fw: c.fw, fh: c.fh };
  },
  /* 逐帧剪影（与 Blocks.sil 同法：模糊+source-in 染色），按帧索引缓存。
     落地阴影/怒气光/落块描边/选中光环都改用它，避免静态皮肤剪影在动画帧变小的部位漏出来。 */
  silCache: new Map(),
  sil(id, a, color, blurFrac) {
    const key = id + "|" + a.sx + "," + a.sy + "|" + color + "|" + blurFrac;
    let e = this.silCache.get(key);
    if (e) return e;
    const b = Math.max(2, Math.round(a.fw * blurFrac)), pad = b * 3, s = SIL_S;
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round((a.fw + pad * 2) * s));
    cv.height = Math.max(1, Math.round((a.fh + pad * 2) * s));
    const c2 = cv.getContext("2d");
    c2.imageSmoothingEnabled = true; c2.imageSmoothingQuality = "high";
    c2.filter = "blur(" + (b * s).toFixed(2) + "px)";
    c2.drawImage(a.img, a.sx, a.sy, a.fw, a.fh, pad * s, pad * s, a.fw * s, a.fh * s);
    c2.filter = "none";
    c2.globalCompositeOperation = "source-in";
    c2.fillStyle = color; c2.fillRect(0, 0, cv.width, cv.height);
    e = { canvas: cv, pad, iw: a.fw, ih: a.fh, s };
    this.silCache.set(key, e);
    silTrim(this.silCache);
    return e;
  }
};

/* ---------------- 全局状态 ---------------- */
let uidSeq = 1;
const G = {
  level: LEVELS[0], theme: THEMES.poke,
  bw: 7, bh: 7, board: [], placed: [], queue: [],
  score: 0, combo: 0, maxCombo: 0, moves: 0, harmony: 1, bestHarmony: 1,
  rng: Math.random, seedBase: 1,
  drag: null, hoverQueue: -1, touchQueue: -1, selected: null,
  fx: [], floaters: [], bubbles: new Map(), shake: 0, flash: 0,
  over: false, started: false, dirty: true,
  undos: 3, history: [],
  seen: new Set(), lastGripeAt: 0, modeName: "",
  t: 0
};
const save = { best: {}, stars: {}, seen: [], muted: false, music: true, unlocked: 1 };

function savePath() { return "pokemino.save.v1"; }
function loadSave() {
  try { const raw = localStorage.getItem(savePath()); if (raw) Object.assign(save, JSON.parse(raw)); } catch (e) { }
  G.seen = new Set(save.seen || []);
  SFX.setMuted(!!save.muted);
}
function persist() {
  save.seen = [...G.seen]; save.muted = !!SFX.muted; save.music = !!SFX.musicOn;
  try { localStorage.setItem(savePath(), JSON.stringify(save)); } catch (e) { }
}

/* ---------------- 规则判定 ---------------- */
function pieceAt(gx, gy) {
  if (gx < 0 || gy < 0 || gx >= G.bw || gy >= G.bh) return null;
  return G.board[gy * G.bw + gx];
}
function neighborsOf(p) {
  const out = [], seen = new Set();
  for (const c of p.cells) for (const d of DIRS) {
    const q = pieceAt(p.gx + c[0] + d[0], p.gy + c[1] + d[1]);
    if (q && q !== p && !seen.has(q.uid)) { seen.add(q.uid); out.push(q); }
  }
  return out;
}
function typeRel(a, b) {
  /* 净判定：同属性算合拍 +1，相克对记 -1、相生对记 +1，
     双方相抵后 net>0 合拍 / net<0 相克 / 0 Neutral——
     避免双属性角色出现「明明同系却相克」的反直觉（如毽子草草/飞行 vs 菊草叶草） */
  let net = 0;
  for (const ta of a.types) for (const tb of b.types) {
    if (ta === tb) { net++; continue; }                 // 同属性合拍
    const A = TYPE_META[ta], B = TYPE_META[tb];
    if (!A || !B) continue;
    if (A.fiery.includes(tb) || B.fiery.includes(ta)) net--;
    else if (A.friendly.includes(tb) || B.friendly.includes(ta)) net++;
  }
  return net > 0 ? 1 : net < 0 ? -1 : 0;
}
function modPen() { return G.level.mod === "gentle" ? 0.5 : G.level.mod === "grumpyAge" ? 1.5 : 1; }
function modBon() { return G.level.mod === "grumpyAge" ? 1.3 : G.level.mod === "harmonyPact" ? 2 : 1; }
function fieldType() { return THEME_FIELD[G.level.theme] || null; }
function hasField(sp) { const ft = fieldType(); return !!ft && sp.types.indexOf(ft) >= 0; }

/* 计算一只宝可梦的心情与得分：纯属性算分（合拍 / 相克 / 场地加成） */
function evaluatePiece(p) {
  const nbs = neighborsOf(p), pen = modPen(), bon = modBon();
  let s = 0; const notes = [], clashes = [];
  for (const q of nbs) {
    const rel = typeRel(p.sp, q.sp);
    if (rel > 0) { const v = Math.round(SC.harm * bon); s += v; notes.push({ text: T("noteHarm", spName(q.sp)), ok: true, val: v }); }
    else if (rel < 0) { const v = -Math.round(SC.clash * pen); s += v; clashes.push(q.uid); notes.push({ text: T("noteClash", spName(q.sp)), ok: false, val: v }); }
  }
  if (hasField(p.sp)) { const v = Math.round(SC.field); s += v; notes.push({ text: T("noteField", TN(fieldType())), ok: true, val: v }); }
  p.notes = notes; p.clashes = clashes; p.nbs = nbs.length;
  p.raw = Math.round(s);
  p.mood = p.raw >= 10 ? 0 : p.raw >= 0 ? 1 : p.raw >= -14 ? 2 : 3;
  return p;
}
/* 属性共鸣：只沿"合拍"关系走的连通块，返回包含 piece 的那一片 */
function harmonyChain(piece) {
  const comp = new Set([piece.uid]), stack = [piece];
  while (stack.length) {
    const cur = stack.pop();
    for (const q of neighborsOf(cur)) if (!comp.has(q.uid) && typeRel(cur.sp, q.sp) > 0) { comp.add(q.uid); stack.push(q); }
  }
  return comp;
}
function evaluateAll() { G.placed.forEach(evaluatePiece); }
function harmonyRatio() {
  if (!G.placed.length) return 1;
  const good = G.placed.filter(p => p.mood <= 1).length;
  return good / G.placed.length;
}

/* ---------------- 拖拽算分预览 ----------------
   把待放棋子临时「放进」棋盘算一遍分，再把现场完整还原——
   复用 evaluateAll / harmonyChain，保证预测值与松手后的真实得分逐项一致
   （基础分、场地、合拍/相克差分、治疗、共鸣链、连击倍率、和平公约归零）。 */
function previewGain(piece, gx, gy) {
  const savedPlaced = G.placed.map(p => ({ p, raw: p.raw, mood: p.mood, notes: p.notes, clashes: p.clashes, nbs: p.nbs, prev: p._prevMood }));
  const savedPiece = { raw: piece.raw, mood: piece.mood, notes: piece.notes, clashes: piece.clashes, nbs: piece.nbs, gx: piece.gx, gy: piece.gy };
  piece.gx = gx; piece.gy = gy;
  G.placed.push(piece);
  for (const c of piece.cells) G.board[(gy + c[1]) * G.bw + gx + c[0]] = piece;
  const before = new Map();
  for (const p of G.placed) if (p !== piece) before.set(p.uid, p.raw || 0);
  evaluateAll();
  let gained = 8 * piece.cells.length + (bulkOf(piece.sp) === "xl" ? 14 : 0) + piece.raw;
  for (const p of G.placed) if (p !== piece) gained += (p.raw || 0) - (before.get(p.uid) || 0);
  gained = Math.max(1, gained);
  let healedN = 0;
  for (const s of savedPlaced) if (s.p.mood <= 1 && (s.prev || 0) > s.p.mood) healedN++;
  gained += 30 * healedN;
  const chainN = harmonyChain(piece).size;
  if (chainN >= SC.chainMin) gained += SC.chainEach * chainN;
  const furious = G.placed.some(p => p.mood >= 2);
  const mult = furious ? 1 : 1 + Math.min(G.combo + 1, 8) * 0.25;
  let pactZero = false;
  if (G.level.mod === "harmonyPact") {
    const good = G.placed.filter(p => p.mood <= 1).length;
    if (good / G.placed.length < 0.5) { pactZero = true; gained = 0; }
  } else {
    gained = Math.round(gained * mult);
  }
  /* ---- 还原现场：棋盘、队列、所有棋子的算分痕迹 ---- */
  G.placed.pop();
  for (const c of piece.cells) G.board[(gy + c[1]) * G.bw + gx + c[0]] = null;
  for (const s of savedPlaced) { s.p.raw = s.raw; s.p.mood = s.mood; s.p.notes = s.notes; s.p.clashes = s.clashes; s.p.nbs = s.nbs; s.p._prevMood = s.prev; }
  piece.raw = savedPiece.raw; piece.mood = savedPiece.mood; piece.notes = savedPiece.notes;
  piece.clashes = savedPiece.clashes; piece.nbs = savedPiece.nbs;
  piece.gx = savedPiece.gx; piece.gy = savedPiece.gy;
  return { gained, chainN, mult, pactZero };
}

/* 能否放：空格 + 必须与已有宝可梦相邻 */
function canPlace(piece, gx, gy) {
  const set = new Set(piece.cells.map(c => c[0] + "," + c[1]));
  const outside = [];
  for (const c of piece.cells) {
    const x = gx + c[0], y = gy + c[1];
    if (x < 0 || y < 0 || x >= G.bw || y >= G.bh) return { ok: false, reason: T("reasonOffMat") };
    if (pieceAt(x, y)) return { ok: false, reason: T("reasonOccupied") };
    for (const d of DIRS) {
      const q = pieceAt(x + d[0], y + d[1]);
      if (q && !set.has((x + d[0] - gx) + "," + (y + d[1] - gy))) outside.push(q);
    }
  }
  if (G.placed.length && !outside.length) return { ok: false, reason: T("reasonAdjacent") };
  return { ok: true, reason: "", touch: [...new Set(outside)] };
}

/* ---------------- 棋子 / 队列 ---------------- */
function makePiece(sp, cells) {
  return {
    uid: uidSeq++, sp, cells: (cells || SHAPES[sp.shape]).map(c => c.slice()),
    rot: 0, flip: false, gx: 0, gy: 0,
    sq: { sx: 1, sy: 1, vx: 0, vy: 0 }, mood: 1, notes: [], clashes: [], nbs: 0,
    born: G.t, phase: (uidSeq * 1.37) % TAU, raw: 0, hover: 0,
    wob: { t0: -99, next: G.t + 2 + Math.random() * 6, amp: 0, a: 0 }, placedAt: -99
  };
}
function drawFromPool() {
  const pool = G.level.pool.filter(id => BY_ID[id]);
  const id = pool[Math.floor(G.rng() * pool.length)];
  return makePiece(BY_ID[id]);
}
function fillQueue() {
  while (G.queue.length < 3) G.queue.push(drawFromPool());
}
function queueHasMove() {
  for (const p of G.queue) if (p && anyWhereFits(p)) return true;
  return false;
}
function anyWhereFits(piece) {
  let cells = piece.cells.map(c => c.slice());
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) {
      for (let y = -4; y < G.bh; y++) for (let x = -4; x < G.bw; x++) {
        if (canPlace({ cells }, x, y).ok) return { x, y, cells };
      }
      cells = rotCells(cells);
    }
    cells = flipCells(piece.cells.map(c => c.slice()));
  }
  return null;
}

/* ---------------- 特效 ---------------- */
function fxPos(p) {
  const b = bbox(p.cells);
  return { x: L.matX + (p.gx + b.w / 2) * L.cell, y: L.matY + (p.gy + b.h / 2) * L.cell, top: L.matY + p.gy * L.cell, b };
}
function floater(x, y, text, c, size) {
  G.floaters.push({ x, y, text, c: c || "#fff", size: size || 22, life: 1, vy: -46 });
}
function burst(x, y, kind, n, c) {
  for (let i = 0; i < (n || 6); i++) {
    const a = Math.random() * TAU, sp = 40 + Math.random() * 130;
    G.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, kind, life: 1, decay: 0.9 - Math.random() * 0.25, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 6, c: c || "#fff", s: 9 + Math.random() * 9 });
  }
}
/* ---------------- 落子 ---------------- */
function placePiece(piece, slotIdx, gx, gy) {
  G.history.push(snapshot());
  if (G.history.length > 24) G.history.shift();

  piece.gx = gx; piece.gy = gy;
  piece.sq.sx = 1.34; piece.sq.sy = 0.68; piece.sq.vx = 0; piece.sq.vy = 0;
  piece.placedAt = G.t;
  G.placed.push(piece);
  for (const c of piece.cells) G.board[(gy + c[1]) * G.bw + gx + c[0]] = piece;
  G.queue.splice(slotIdx, 1); fillQueue();
  G.touchQueue = -1; // 队列索引已整体左移，选中标记作废
  G.selected = piece.uid; G.moves++;
  G.seen.add(piece.sp.id);

  const before = new Map();
  for (const p of G.placed) if (p !== piece) before.set(p.uid, p.raw || 0);
  evaluateAll();
  const healed = G.placed.filter(p => p !== piece && p.mood <= 1 && (p._prevMood || 0) > p.mood);
  G.placed.forEach(p => p._prevMood = p.mood);

  const cellsN = piece.cells.length;
  let gained = 8 * cellsN + (bulkOf(piece.sp) === "xl" ? 14 : 0) + piece.raw;
  for (const p of G.placed) if (p !== piece) gained += (p.raw || 0) - (before.get(p.uid) || 0);
  gained = Math.max(1, gained);

  const healedN = healed.length;
  if (healedN) { gained += 30 * healedN; SFX.reconcile(); }

  // 属性共鸣：新子加入的合拍连通链达到 chainMin 只，按链长加分
  const chainN = harmonyChain(piece).size;
  const chainBonus = chainN >= SC.chainMin ? SC.chainEach * chainN : 0;
  if (chainBonus) gained += chainBonus;

  const furious = G.placed.some(p => p.mood >= 2);
  if (furious) { G.combo = 0; } else { G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); }
  const mult = 1 + Math.min(G.combo, 8) * 0.25;
  if (G.level.mod === "harmonyPact" && harmonyRatio() < 0.5) {
    floater(fxPos(piece).x, fxPos(piece).top - 6, T("pactZero"), "#c9a0a0", 18);
    gained = 0;
  } else {
    gained = Math.round(gained * mult);
    G.score += gained;
  }

  const P = fxPos(piece);
  SFX.place();
  if (piece.mood <= 1) {
    SFX.happy(G.combo % 6);
    burst(P.x, P.top + L.cell * 0.2, "heart", piece.mood === 0 ? 8 : 4, "#ff9ec4");
  } else { SFX.angry(); G.shake = Math.max(G.shake, 8); burst(P.x, P.top + L.cell * 0.2, "anger", 5, "#ff5a4a"); }
  for (const uid of piece.clashes) {
    const q = G.placed.find(x => x.uid === uid); if (!q) continue;
    const A = fxPos(piece), B = fxPos(q);
    burst((A.x + B.x) / 2, (A.y + B.y) / 2, "spark", 6, "#ffd24a");
  }
  floater(P.x, P.top - 8, (gained > 0 ? "+" : "") + fmt(gained), gained > 0 ? "#fff6d8" : "#e8b0b0", gained >= 200 ? 34 : 24);
  if (G.combo >= 2) floater(P.x, P.top - 44, T("comboFloat", G.combo), "#ffe98a", 20);
  if (healedN) floater(P.x, P.top - 72, T("healFloat", 30 * healedN), "#a8f0b8", 20);
  if (chainBonus) { floater(P.x, P.top - 96, T("resonanceFloat", chainN, fmt(chainBonus)), "#9fe0ff", 22); burst(P.x, P.top + L.cell * 0.2, "star", 8, "#8fd8ff"); SFX.combo(chainN); }
  if (mult > 1 && gained > 0) floater(P.x + L.cell * 0.9, P.top + 10, `×${mult.toFixed(2)}`, "#ffd0a0", 16);

  // 邻居被挤到的果冻反应
  for (const q of neighborsOf(piece)) { q.sq.vy += 3.4; q.sq.vx -= 1.1; }

  G.harmony = harmonyRatio(); G.bestHarmony = Math.max(G.bestHarmony, G.harmony);
  if (G.combo && G.combo % 3 === 0) SFX.combo(G.combo);
  if (!queueHasMove()) endGame();
  syncHUD(); persist();
}

/* ---------------- 存档快照 / 撤销 ---------------- */
/* 还原朝向：优先用快照记录的 rot/flip；缺省时从 cells 反推（D4 共 8 种组合 brute force） */
function setOrient(p, rec) {
  if (rec.rot != null) { p.rot = rec.rot; p.flip = !!rec.flip; return; }
  const key = cs => cs.map(c => c[0] + "," + c[1]).sort().join(";");
  const target = key(p.cells);
  for (let f = 0; f < 2; f++) {
    let cs = SHAPES[p.sp.shape].map(c => c.slice());
    if (f) cs = flipCells(cs);
    for (let r = 0; r < 4; r++) {
      if (key(cs) === target) { p.rot = r; p.flip = !!f; return; }
      cs = rotCells(cs);
    }
  }
}
function snapshot() {
  return {
    placed: G.placed.map(p => ({ uid: p.uid, id: p.sp.id, gx: p.gx, gy: p.gy, cells: p.cells.map(c => c.slice()), rot: p.rot, flip: p.flip })),
    queue: G.queue.map(p => ({ uid: p.uid, id: p.sp.id, cells: p.cells.map(c => c.slice()), rot: p.rot, flip: p.flip })),
    score: G.score, combo: G.combo, maxCombo: G.maxCombo, moves: G.moves, harmony: G.harmony
  };
}
function restore(s) {
  G.placed = []; G.board = new Array(G.bw * G.bh).fill(null);
  for (const s2 of s.placed) {
    const p = makePiece(BY_ID[s2.id], s2.cells); p.uid = s2.uid; p.gx = s2.gx; p.gy = s2.gy;
    setOrient(p, s2);
    G.placed.push(p);
    for (const c of p.cells) G.board[(p.gy + c[1]) * G.bw + p.gx + c[0]] = p;
  }
  G.queue = s.queue.map(q => { const p = makePiece(BY_ID[q.id], q.cells); p.uid = q.uid; setOrient(p, q); return p; });
  G.score = s.score; G.combo = s.combo; G.maxCombo = s.maxCombo; G.moves = s.moves;
  evaluateAll(); G.harmony = harmonyRatio(); G.over = false; G.selected = G.placed.length ? G.placed[G.placed.length - 1].uid : null;
}
function undo() {
  if (G.over || !G.history.length || G.undos <= 0) { SFX.invalid(); return; }
  restore(G.history.pop());
  G.undos--;
  SFX.squish(); toast(T("undoToast")); syncHUD(); persist();
}

/* ---------------- 开局 / 结束 ---------------- */
function startLevel(lv, opts = {}) {
  G.level = lv; G.theme = THEMES[lv.theme] || THEMES.poke;
  G.bw = lv.w; G.bh = lv.h;
  G.board = new Array(G.bw * G.bh).fill(null);
  G.placed = []; G.queue = []; G.history = []; G.undos = 3;
  G.score = 0; G.combo = 0; G.maxCombo = 0; G.moves = 0;
  G.harmony = 1; G.bestHarmony = 1; G.over = false; G.started = true;
  G.fx = []; G.floaters = []; G.bubbles.clear(); G.selected = null; G.drag = null; G.touchQueue = -1;
  G.seedBase = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
  G.rng = mulberry32(G.seedBase);
  G.modeName = lv.endless ? (opts.daily ? T("modeDaily") : T("modeEndless")) : T("modeLevel", lv.id);
  G.saveKey = lv.id ? "L" + lv.id : (opts.daily ? "D" + new Date().toLocaleDateString("sv-SE") : "E");
  G.daily = !!opts.daily;
  closeModal(); layout(); fillQueue(); syncHUD(); persist();
}
function endGame() {
  if (G.over) return;
  G.over = true; G.drag = null;
  SFX.over();
  const key = G.level.id ? "L" + G.level.id : "E";
  const prevBest = save.best[key] || 0;
  let stars = 0;
  if (G.level.stars) stars = G.score >= G.level.stars[2] ? 3 : G.score >= G.level.stars[1] ? 2 : G.score >= G.level.stars[0] ? 1 : 0;
  if (G.score > prevBest) save.best[key] = G.score;
  save.stars[key] = Math.max(save.stars[key] || 0, stars);
  if (G.level.id && stars > 0) save.unlocked = Math.max(save.unlocked || 1, Math.min(LEVELS.length, G.level.id + 1));
  persist();
  G.lastResult = { stars, prevBest, rec: G.score > prevBest };
  showResult(stars, prevBest);
}

/* =====================================================================
   渲染
   ===================================================================== */
const cv = document.getElementById("scene");
const ctx = cv.getContext("2d");
const L = { w: 900, h: 700, cell: 64, matX: 0, matY: 0, matW: 0, matH: 0, queueH: 120, slots: [] };

function layout() {
  const host = cv.parentElement;
  const bar = document.getElementById("touchBar");
  const barH = bar && bar.offsetParent !== null ? bar.offsetHeight + 8 : 0;
  const w = Math.max(320, host.clientWidth), h = Math.max(300, host.clientHeight - barH);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + "px"; cv.style.height = h + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  L.w = w; L.h = h;
  const pad = 16, narrow = w < 700;
  const queueH = clamp(h * (narrow ? 0.25 : 0.21), narrow ? 116 : 92, 148);
  L.queueH = queueH;
  const availH = h - queueH - pad * 2;
  L.cell = clamp(Math.min((w - pad * 2) / G.bw, availH / G.bh), 34, 108);
  L.matW = L.cell * G.bw; L.matH = L.cell * G.bh;
  L.matX = Math.round((w - L.matW) / 2);
  L.matY = Math.round(queueH + pad + (availH - L.matH) / 2);
  const slotW = Math.min((w - 46) / 3 - 12, L.cell * 2.5), slotH = queueH - 22;
  const total = slotW * 3 + 12 * 2, sx0 = Math.round((w - total) / 2);
  L.slots = [0, 1, 2].map(i => ({ x: Math.round(sx0 + i * (slotW + 12)), y: 10, w: Math.round(slotW), h: Math.round(slotH) }));
}

/* emoji 图标位图化：性能录制实测 fillText 彩色 emoji 每帧重栅格化占 CPU ~17%
   （字号被 sin() 脉冲调制导致字形缓存永不命中）。改为 assets/emoji/ 下的透明
   PNG 一次加载、每帧 drawImage；图片未就绪/加载失败时回落系统 emoji 字体。
   alpha 语义与原实现一致（绝对值覆盖环境 globalAlpha）。 */
const EMOJI_ART = {
  "💚": "heart_green", "💗": "heart_pink", "⚡": "bolt", "💢": "anger", "😾": "angry_cat",
  "⭐": "star", "💤": "zzz", "💫": "dizzy", "🎵": "music_note", "🪙": "coin",
  "✨": "sparkles", "💥": "clash", "👇": "hand_down"
};
const _emojiImgs = new Map();
function emojiImg(g) {
  const name = EMOJI_ART[g]; if (!name) return null;
  let im = _emojiImgs.get(g);
  if (im === undefined) {
    im = new Image();
    im.onerror = () => { _emojiImgs.set(g, null); }; // 永久回落字体
    im.src = "assets/emoji/" + name + ".png";
    _emojiImgs.set(g, im);
  }
  return im && im.complete && im.naturalWidth ? im : null;
}
function emoji(txt, x, y, size, alpha) {
  const im = emojiImg(txt);
  if (im) {
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    const w = im.naturalWidth / im.naturalHeight * size;
    ctx.drawImage(im, x - w / 2, y - size / 2, w, size);
    ctx.globalAlpha = prev;
    return;
  }
  ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(txt, x, y); ctx.restore();
}
function cjk(px, weight) { return `${weight || 600} ${px}px -apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`; }

function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/* ---------- 地垫 ---------- */
function drawMat() {
  const { matX: x, matY: y, matW: w, matH: h, cell } = L, th = G.theme;
  ctx.save();
  ctx.shadowColor = "rgba(60,30,20,.35)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
  rrect(x - 14, y - 14, w + 28, h + 28, 26); ctx.fillStyle = th.edge; ctx.fill();
  ctx.restore();
  ctx.save();
  rrect(x - 14, y - 14, w + 28, h + 28, 26); ctx.clip();
  const g = ctx.createLinearGradient(x, y - 14, x + w, y + h);
  g.addColorStop(0, shade(th.mat, 14)); g.addColorStop(0.5, th.mat); g.addColorStop(1, shade(th.mat, -16));
  ctx.fillStyle = g; ctx.fillRect(x - 14, y - 14, w + 28, h + 28);
  // 锯齿纹（参考 Catomino 的地垫）：细密针织人字纹
  const half = cell * 0.19, amp = cell * 0.15, rowH = cell * 0.38;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.lineWidth = cell * 0.072;
  ctx.strokeStyle = rgba(th.mat2, 0.4);
  for (let yy = y - 8 + rowH, row = 0; yy < y + h + rowH; yy += rowH, row++) {
    const off = (row % 2) * half;
    ctx.beginPath();
    let i = 0;
    for (let xx = x - 20 + off; xx <= x + w + 20; xx += half, i++) {
      const py = yy + ((i % 2) ? -amp : 0);
      if (i === 0) ctx.moveTo(xx, py); else ctx.lineTo(xx, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // 中央 Poké Ball 分割线
  if (G.level.theme === "poke") {
    ctx.globalAlpha = 0.22; ctx.fillStyle = "#fff";
    ctx.fillRect(x, y + h / 2 - 3, w, 6);
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, cell * 0.62, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  rrect(x - 14, y - 14, w + 28, h + 28, 26);
  ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.stroke();

  // 格子
  for (let gy = 0; gy < G.bh; gy++) for (let gx = 0; gx < G.bw; gx++) {
    const cx = x + gx * cell, cy = y + gy * cell;
    rrect(cx + cell * 0.07, cy + cell * 0.07, cell * 0.86, cell * 0.86, cell * 0.16);
    ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.fill();
  }
}

/* ---------- 一只宝可梦 ---------- */
function drawPieceBody(p, cell, ox, oy, opt = {}) {
  const bb = bbox(p.cells), W = bb.w * cell, H = bb.h * cell;
  const cx = ox + W / 2, cy = oy + H / 2;
  const sx = opt.sx == null ? 1 : opt.sx, sy = opt.sy == null ? 1 : opt.sy;
  ctx.save();
  const py = opt.pivotBottom ? oy + H : cy;   // 呼吸/挤压以底边为轴，脚不离地
  if (opt.wob) { ctx.translate(cx, py); ctx.rotate(opt.wob); ctx.translate(-cx, -py); }
  ctx.translate(cx, py); ctx.scale(sx, sy); ctx.translate(-cx, -py);
  if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
  const bimg = Blocks.ready(p.sp.id);
  const r = cell * (bimg ? 0.26 : 0.42);          // 积木模式：圆角收紧，读起来才是"几块骰子"

  // 落地阴影
  ctx.save();
  if (bimg) {
    const sil = pieceSil(p, bimg, "rgba(45,25,20,1)", 0.022);
    ctx.globalAlpha = (opt.alpha == null ? 1 : opt.alpha) * 0.85;
    drawBlockSil(p, sil, cx, cy, cell, cell * 0.06);
  } else {
    blobPath(ctx, p.cells, cell, r, ox, oy + cell * 0.075);
    ctx.fillStyle = "rgba(45,25,20,.22)"; ctx.filter = "blur(3px)"; ctx.fill();
  }
  ctx.restore();


  // 炸毛红光
  if (p.mood >= 2 && !opt.ghost) {
    const pulse = 0.5 + 0.5 * Math.sin(G.t * 5 + p.phase);
    ctx.save();
    if (bimg) {
      const sil = pieceSil(p, bimg, "#ff4a3a", 0.030);
      ctx.globalAlpha = 0.20 + 0.22 * pulse;
      drawBlockSil(p, sil, cx, cy, cell, 0);
    } else {
      blobPath(ctx, p.cells, cell, r, ox, oy);
      ctx.lineWidth = cell * (0.10 + 0.05 * pulse); ctx.strokeStyle = rgba("#ff4a3a", 0.22 + 0.2 * pulse);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* 选中光环：放大一圈的白色剪影垫在本体下层，只露出外圈光边。
     旧版把同尺寸白剪影盖在本体上方，脉冲透明度 0.30-0.58 会把选中的棋子整体罩白发灰。 */
  if (G.selected === p.uid && !opt.ghost) {
    const pulse = 0.5 + 0.5 * Math.sin(G.t * 4.5);
    ctx.save();
    ctx.globalAlpha = (opt.alpha == null ? 1 : opt.alpha) * (0.55 + 0.35 * pulse);
    if (bimg) {
      const sil = pieceSil(p, bimg, "#ffffff", 0.024);
      drawBlockSil(p, sil, cx, cy, cell * 1.13, 0);
    } else {
      blobPath(ctx, p.cells, cell, r, ox, oy);
      ctx.setLineDash([cell * 0.2, cell * 0.14]); ctx.lineWidth = 5;
      ctx.lineDashOffset = -G.t * 30; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.stroke();
    }
    ctx.restore();
  }

  if (bimg) {
    drawBlockBody(p, cell, ox, oy, W, H, bimg, r);
  } else {
    // 积木图加载完成前的纯色占位，加载完即被本体覆盖
    ctx.save();
    blobPath(ctx, p.cells, cell, r, ox, oy); ctx.clip();
    const gr = ctx.createLinearGradient(ox, oy, ox + W * 0.25, oy + H);
    gr.addColorStop(0, shade(p.sp.c1, 30)); gr.addColorStop(0.55, p.sp.c1); gr.addColorStop(1, shade(p.sp.c1, -34));
    ctx.fillStyle = gr; ctx.fillRect(ox - cell, oy - cell, W + cell * 2, H + cell * 2);
    ctx.restore();
  }

  // 落块绿描边闪光（参考视频：放下后形状闪一圈亮绿，0.6s 淡出；画在身体之上才不会被绿色地垫吞掉）
  if (!opt.ghost && p.placedAt > -90 && G.t - p.placedAt < 0.6) {
    const k = 1 - (G.t - p.placedAt) / 0.6;
    ctx.save();
    if (bimg) {
      // 先铺外扩绿剪影、再重盖身体 → 只留外圈一圈绿边（参考视频的描边感）
      const sil = pieceSil(p, bimg, "#8dffae", 0.05);
      ctx.globalAlpha = k * 0.9;
      drawBlockSil(p, sil, cx, cy, cell, 0);
      ctx.globalAlpha = 1;
      drawBlockBody(p, cell, ox, oy, W, H, bimg, r);
    } else {
      ctx.globalAlpha = k * 0.95;
      blobPath(ctx, p.cells, cell, r, ox, oy);
      ctx.lineWidth = Math.max(2.5, cell * 0.07); ctx.strokeStyle = "#8dffae"; ctx.stroke();
    }
    ctx.restore();
  }

  // 心情徽章
  if (!opt.ghost) {
    const M = MOODS[p.mood];
    if (p.mood >= 2) {
      const solo = p.cells.length === 1;
      const bx = Math.min(ox + W - cell * (solo ? -0.12 : 0.12), L.w - cell * 0.22), by = oy + cell * (solo ? -0.1 : 0.1);
      ctx.beginPath(); ctx.arc(bx, by, cell * (solo ? 0.175 : 0.2), 0, TAU);
      ctx.fillStyle = M.c; ctx.globalAlpha = (opt.alpha == null ? 1 : opt.alpha) * (0.82 + 0.18 * Math.sin(G.t * 6 + p.phase)); ctx.fill();
      ctx.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2; ctx.stroke();
      emoji(p.mood === 3 ? "💢" : "😾", bx, by + 1, cell * (p.cells.length === 1 ? 0.22 : 0.26));
    } else if (p.mood === 0 && Math.sin(G.t * 1.3 + p.phase) > 0.2) {
      emoji("✨", ox + W - cell * 0.1, oy + cell * 0.12, cell * 0.26, 0.9);
    }
  }
  ctx.restore();
}

/* ---------- 积木身体：图完整放进本格区域，不裁切、不描边、不画格缝 ---------- */
function blockPlace(img, W, H, ox, oy) {
  const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
  const s = Math.min(W / iw, H / ih);        // 只保证"在格子范围内"，宁可留白也不出格
  const dw = iw * s, dh = ih * s;
  return { s, dw, dh, dx: ox + (W - dw) / 2, dy: oy + (H - dh) / 2 };
}

/* D4 朝向变换：平移到 (cx,cy) 后按 p.rot 旋转、p.flip 镜像。
   基础形象是按 SHAPES[sp.shape] 的原始布局画的，所以先按基础 bbox  contain，
   再整体套变换——形象始终是「同一只玩具换个角度」，朝向和格子一致。
   注意调用顺序：先 rotate（最左矩阵，最后作用于形象）再 scale（先作用于形象），
   对应不变量 cells = ρ^rot ∘ μ^flip(base)。 */
function blockArtXf(p, cx, cy, cell) {
  const bb = bbox(SHAPES[p.sp.shape]);
  const bw0 = bb.w * cell, bh0 = bb.h * cell;
  ctx.translate(cx, cy);
  ctx.rotate((p.rot % 4) * Math.PI / 2);
  if (p.flip) ctx.scale(-1, 1);
  return { bw0, bh0 };
}

/* 积木剪影（落地阴影/怒气红光/选中光环）用同一朝向绘制；dy 是屏幕空间偏移，不随方块旋转 */
function drawBlockSil(p, sil, cx, cy, cell, dy) {
  ctx.save();
  const t = blockArtXf(p, cx, cy + (dy || 0), cell);
  const k = Math.min(t.bw0 / sil.iw, t.bh0 / sil.ih);
  const iw = sil.iw * k, ih = sil.ih * k;
  const kc = k / (sil.s || 1);   // 缓存按 SIL_S 降分辨率存，画时放大回去（几何不变）
  ctx.drawImage(sil.canvas, -iw / 2 - sil.pad * k, -ih / 2 - sil.pad * k,
    sil.canvas.width * kc, sil.canvas.height * kc);
  ctx.restore();
}

/* 剪影统一来源：有动画帧用当前帧剪影（变换与 drawBlockBody 完全一致），否则静态积木皮肤剪影 */
function pieceSil(p, bimg, color, blurFrac) {
  const a = BlockAnim.frame(p.sp.id);
  if (a) return BlockAnim.sil(p.sp.id, a, color, blurFrac);
  return Blocks.sil(p.sp.id, bimg, color, blurFrac);
}

function drawBlockBody(p, cell, ox, oy, W, H, img, r) {
  ctx.save();
  const t = blockArtXf(p, ox + W / 2, oy + H / 2, cell);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const a = BlockAnim.frame(p.sp.id);
  if (a) {
    // 动画帧画布与形状 bbox 同比例 → contain 精确铺满，玩具落位与静态图一致
    const s = Math.min(t.bw0 / a.fw, t.bh0 / a.fh);
    const dw = a.fw * s, dh = a.fh * s;
    ctx.drawImage(a.img, a.sx, a.sy, a.fw, a.fh, -dw / 2, -dh / 2, dw, dh);
  } else {
    const b = blockPlace(img, t.bw0, t.bh0, -t.bw0 / 2, -t.bh0 / 2);
    ctx.drawImage(img, b.dx, b.dy, b.dw, b.dh);
  }
  ctx.restore();
}

/* ---------- 合拍标记（合拍邻居交界处的跳动小绿心；连线画在本体下层看不见，改用心形徽章） ---------- */
function drawHarmonyLinks() {
  const done = new Set();
  for (const p of G.placed) for (const q of neighborsOf(p)) {
    const k = Math.min(p.uid, q.uid) + "-" + Math.max(p.uid, q.uid);
    if (done.has(k)) continue; done.add(k);
    if (typeRel(p.sp, q.sp) <= 0) continue;
    const A = fxPos(p), B = fxPos(q);
    const pulse = 0.85 + 0.15 * Math.sin(G.t * 3 + p.phase);
    emoji("💚", (A.x + B.x) / 2, (A.y + B.y) / 2, Math.max(12, L.cell * 0.22) * pulse, 0.9);
  }
}

/* ---------- 属性相克连线 ---------- */
function drawClashes() {
  const done = new Set();
  for (const p of G.placed) for (const uid of p.clashes) {
    const k = Math.min(p.uid, uid) + "-" + Math.max(p.uid, uid);
    if (done.has(k)) continue; done.add(k);
    const q = G.placed.find(x => x.uid === uid); if (!q) continue;
    const A = fxPos(p), B = fxPos(q);
    ctx.save();
    ctx.setLineDash([5, 6]); ctx.lineDashOffset = -G.t * 26;
    ctx.strokeStyle = rgba("#ff8a3a", 0.5 + 0.25 * Math.sin(G.t * 6)); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    ctx.restore();
    const pulse = 0.7 + 0.3 * Math.sin(G.t * 9 + p.phase);
    emoji("💥", (A.x + B.x) / 2, (A.y + B.y) / 2, 18 * pulse, 0.85);
  }
}

/* ---------- 上方待放置队列 ---------- */
function drawQueue() {
  L.slots.forEach((s, i) => {
    const p = G.queue[i]; if (!p) return;
    const isDrag = G.drag && G.drag.slot === i;
    const hot = (G.hoverQueue === i || G.touchQueue === i) && !G.drag;
    ctx.save();
    rrect(s.x, s.y, s.w, s.h, 18);
    ctx.fillStyle = hot ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.14)";
    ctx.fill();
    ctx.lineWidth = hot ? 2.5 : 1.5; ctx.strokeStyle = hot ? "rgba(255,255,255,.8)" : "rgba(255,255,255,.38)";
    ctx.stroke();
    ctx.restore();

    const bb = bbox(p.cells);
    const c2 = Math.min((s.w - 26) / bb.w, (s.h - 26) / bb.h) * 0.92;
    const ox = s.x + (s.w - bb.w * c2) / 2, oy = s.y + (s.h - bb.h * c2) / 2 + 4;
    const bump = hot ? 1.05 : 1;
    drawPieceBody(p, c2, ox, oy, { alpha: isDrag ? 0.22 : 1, sx: bump, sy: bump, wob: p.wob.a * 1.5 });

    // 体型标签（右上）
    ctx.font = cjk(10, 700); ctx.textAlign = "right"; ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(255,255,255,.8)";
    ctx.fillText(T("cellsBulk", p.cells.length, bulkName(bulkOf(p.sp))), s.x + s.w - 7, s.y + 7);
    // 属性徽章 + 场地加成提示（底部）
    const tight = s.w < 158;
    let tx = s.x + 6; const ty = s.y + s.h - 23;
    const pills = p.sp.types.map(t => ({ label: TN(t), c: TYPE_META[t].c }));
    if (hasField(p.sp)) pills.push({ label: T("fieldPlus", SC.field), c: "#e8a838" });
    for (const pl of pills) {
      ctx.font = cjk(tight ? 13 : 11, 700);
      const w = ctx.measureText(pl.label).width + (tight ? 10 : 14);
      if (tx + w > s.x + s.w - 6) break;
      rrect(tx, ty, w, 18, 9); ctx.fillStyle = rgba(pl.c, 0.92); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(pl.label, tx + (tight ? 5 : 7), ty + 9.5);
      tx += w + 4;
    }
  });
}

/* ---------- 拖拽中的宝可梦 ---------- */
function drawDrag() {
  const d = G.drag; if (!d) return;
  const p = d.piece, bb = bbox(p.cells), cell = L.cell;
  const freeX = d.px - bb.w * cell / 2, freeY = d.py - bb.h * cell / 2 - (d.lift || 14);
  const onBoard = d.gx != null;
  ctx.save();
  if (onBoard) {
    const ok = d.res.ok;
    p.cells.forEach(c => {
      const x = L.matX + (d.gx + c[0]) * cell, y = L.matY + (d.gy + c[1]) * cell;
      rrect(x + cell * 0.05, y + cell * 0.05, cell * 0.9, cell * 0.9, cell * 0.18);
      ctx.fillStyle = ok ? "rgba(120,225,140,.42)" : "rgba(235,90,70,.4)";
      ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = ok ? "rgba(150,255,170,.95)" : "rgba(255,140,120,.95)";
      ctx.stroke();
    });
    drawPieceBody(p, cell, L.matX + d.gx * cell, L.matY + d.gy * cell, { alpha: ok ? 1 : 0.8, ghost: !ok });
    // 落点预览：贴到的每个邻居显示合拍(+)/相克(-)分值，看准再松手
    if (ok && d.res && d.res.touch) {
      const seen = new Set();
      for (const c of p.cells) for (const dir of DIRS) {
        const x = d.gx + c[0], y = d.gy + c[1];
        const q = pieceAt(x + dir[0], y + dir[1]);
        if (!q || q === p || seen.has(q.uid)) continue;
        seen.add(q.uid);
        const rel = typeRel(p.sp, q.sp);
        const bx = L.matX + (x + 0.5 + dir[0] * 0.5) * cell, by = L.matY + (y + 0.5 + dir[1] * 0.5) * cell;
        const label = rel > 0 ? `+${Math.round(SC.harm * modBon())}` : rel < 0 ? `-${Math.round(SC.clash * modPen())}` : "±0";
        ctx.save();
        ctx.font = cjk(12, 800);
        const w = Math.max(30, ctx.measureText(label).width + 12);
        const px = clamp(bx - w / 2, 4, L.w - w - 4), py = clamp(by - 11, L.queueH + 2, L.h - 26);
        rrect(px, py, w, 22, 11);
        ctx.fillStyle = rel > 0 ? "rgba(63,160,84,.95)" : rel < 0 ? "rgba(214,64,50,.95)" : "rgba(125,125,125,.72)";
        ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(label, px + w / 2, py + 11.5);
        ctx.restore();
      }
    }
    // 总分预览：这一手能拿多少分（基础+场地+邻居差分+治疗+共鸣+倍率全含）
    if (ok && d.preview) {
      const pv = d.preview;
      const label = (pv.pactZero ? "×0" : "+" + fmt(pv.gained)) + (pv.chainN >= SC.chainMin ? "  🔗" + pv.chainN : "");
      ctx.save();
      ctx.font = cjk(15, 900);
      const w = ctx.measureText(label).width + 20;
      const bx = clamp(L.matX + (d.gx + bb.w / 2) * cell - w / 2, 6, L.w - w - 6);
      const by = clamp(L.matY + d.gy * cell - 30, L.queueH + 4, L.h - 30);
      rrect(bx, by, w, 26, 13);
      ctx.fillStyle = "rgba(28,26,34,.85)"; ctx.fill();
      ctx.strokeStyle = pv.pactZero ? "rgba(200,200,210,.6)" : "rgba(255,225,130,.9)";
      ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = pv.pactZero ? "#c9c9d4" : "#ffe98a";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, bx + w / 2, by + 13.5);
      ctx.restore();
    }
    if (!ok && d.res.reason) {
      ctx.font = cjk(13, 700); const w = ctx.measureText(d.res.reason).width + 18;
      const bx = clamp(d.px - w / 2, 6, L.w - w - 6), by = freeY - 26;
      rrect(bx, by, w, 24, 12); ctx.fillStyle = "rgba(220,70,55,.92)"; ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(d.res.reason, bx + w / 2, by + 12);
    }
  } else {
    drawPieceBody(p, cell, freeX, freeY, { alpha: 0.96, sx: 1.05, sy: 1.05, wob: Math.sin(G.t * 5) * 0.02 });
  }
  ctx.restore();
}

/* ---------- 粒子 / 飘字 / 抱怨气泡 ---------- */
function drawEffects() {
  for (const f of G.fx) {
    const a = clamp(f.life, 0, 1);
    const glyph = { heart: "💗", spark: "⚡", anger: "💢", star: "⭐", zzz: "💤", poof: "💫", note: "🎵", coin: "🪙" }[f.kind] || "✨";
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.globalAlpha = a;
    emoji(glyph, 0, 0, f.s * (0.7 + 0.6 * (1 - a)));
    ctx.restore();
  }
  for (const f of G.floaters) {
    const a = clamp(f.life, 0, 1);
    const fx = clamp(f.x, 46, L.w - 46), fy = Math.max(f.y, L.matY - 4);
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = cjk(f.size, 800); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(60,30,25,.5)"; ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.c; ctx.fillText(f.text, fx, fy);
    ctx.restore();
  }
}

function drawEmptyHint() {
  if (G.placed.length || G.over) return;
  const s = 0.5 + 0.5 * Math.sin(G.t * 2.4);
  ctx.save(); ctx.globalAlpha = 0.55 + 0.35 * s;
  ctx.font = cjk(Math.min(22, L.w / 22), 800); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 5; ctx.strokeStyle = "rgba(70,40,30,.45)";
  const size = Math.min(22, L.w / 22), cy0 = L.matY + L.matH / 2;
  const lines = [T("hintDrag"), T("hintAdjacent")];
  if (ctx.measureText(lines[0]).width > L.w - 28) { ctx.font = cjk(size * 0.86, 800); }
  for (let i = 0; i < lines.length; i++) {
    const yy = cy0 + (i - (lines.length - 1) / 2) * size * 1.5;
    ctx.strokeText(lines[i], L.w / 2, yy); ctx.fillStyle = "#fff"; ctx.fillText(lines[i], L.w / 2, yy);
  }
  emoji("👇", L.w / 2, cy0 + size * 1.5 + 30 + 6 * s, 30);
  ctx.restore();
}

/* ---------- 物理 & 主循环 ---------- */
/* 随机小动作：每只偶尔一次歪头摇摆（阻尼振荡），场上和队列共用 */
function stepWobble(p) {
  const w = p.wob;
  if (w.t0 < -90) {
    w.a = 0;
    if (G.t >= w.next) { w.t0 = G.t; w.amp = (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.025); }
    return;
  }
  const tau = G.t - w.t0;
  if (tau > 1.6) { w.t0 = -99; w.next = G.t + 4 + Math.random() * 5; w.a = 0; return; }
  w.a = w.amp * Math.sin(tau * 7.5) * Math.exp(-2.6 * tau);
}
function stepPhysics(dt) {
  const k = 190, c = 14;
  for (const p of G.placed) {
    const s = p.sq;
    s.vx += (-k * (s.sx - 1) - c * s.vx) * dt; s.sx += s.vx * dt;
    s.vy += (-k * (s.sy - 1) - c * s.vy) * dt; s.sy += s.vy * dt;
    s.sx = clamp(s.sx, 0.55, 1.6); s.sy = clamp(s.sy, 0.55, 1.6);
  }
  for (const p of G.placed) stepWobble(p);
  for (const p of G.queue) stepWobble(p);
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i];
    f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.kind === "zzz" ? -40 : 210) * dt;
    f.vx *= 0.99; f.rot += f.vr * dt; f.life -= dt * (f.kind === "zzz" ? 0.5 : 1.1);
    if (f.life <= 0) G.fx.splice(i, 1);
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.y += f.vy * dt; f.vy *= 0.94; f.life -= dt * 0.8;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
  for (const [uid, b] of G.bubbles) { b.life -= dt * 0.28; if (b.life <= 0) G.bubbles.delete(uid); }
  G.shake *= Math.pow(0.0016, dt);
}

/* =====================================================================
   界面 / DOM
   ===================================================================== */
const $ = s => document.querySelector(s);
function setTxt(sel, v) { const e = $(sel); if (e) e.textContent = v; }
function html(sel, v) { const e = $(sel); if (e) e.innerHTML = v; }

let toastTimer = null;
function toast(msg) {
  const t = $("#toast"); if (!t) return;
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}
function typeChip(t) { const M = TYPE_META[t]; return `<span class="chip type" style="background:${M.c}">${TN(t)}</span>`; }

function inspectTarget() {
  if (G.drag) return { p: G.drag.piece, src: "queue" };
  if (G.hoverQueue >= 0 && G.queue[G.hoverQueue]) return { p: G.queue[G.hoverQueue], src: "queue" };
  if (G.touchQueue >= 0 && G.queue[G.touchQueue]) return { p: G.queue[G.touchQueue], src: "queue" };
  const sel = G.placed.find(p => p.uid === G.selected);
  if (sel) return { p: sel, src: "board" };
  return null;
}
function updateInspector() {
  const body = $("#insBody"), empty = $("#insEmpty");
  const tgt = inspectTarget();
  if (!body || !empty) return;
  if (!tgt) { body.style.display = "none"; empty.style.display = "block"; return; }
  body.style.display = "block"; empty.style.display = "none";
  const p = tgt.p, sp = p.sp;
  const M = MOODS[p.mood];
  setTxt("#insName", spName(sp)); setTxt("#insEn", sp.en + " · " + T("dexNo", String(sp.id).padStart(3, "0")));
  html("#insTypes", sp.types.map(typeChip).join(""));
  const img = $("#insImg");
  if (img) { img.src = Blocks.srcFor(sp); img.style.display = ""; }
  const moodLine = $("#insMood");
  if (moodLine) moodLine.innerHTML = tgt.src === "board"
    ? `<span class="mood" style="background:${M.c}">${M.emoji} ${moodName(M)}</span><span class="pts">${T("ptsNeighbors", (p.raw >= 0 ? "+" : "") + p.raw, p.nbs)}</span>`
    : `<span class="mood" style="background:#9aa">${T("notPlaced")}</span><span class="pts">${T("cellsBulk", SHAPES[sp.shape].length, bulkName(bulkOf(sp)))}</span>`;

  const items = tgt.src === "board" ? p.notes : [
    { text: T("demandGeneral", Math.round(SC.harm * modBon()), Math.round(SC.clash * modPen())), ok: null, val: null },
    ...(hasField(sp) ? [{ text: T("demandField", TN(fieldType()), SC.field), ok: true, val: null }] : [])
  ];
  html("#insDemands", items.map(n => {
    const mark = n.ok === null ? "◦" : n.ok ? "✓" : "✕";
    const cls = n.ok === null ? "maybe" : n.ok ? "yes" : "no";
    return `<li class="${cls}"><i>${mark}</i><span>${n.text}</span>${n.val != null ? `<em>${n.val > 0 ? "+" : ""}${n.val}</em>` : ""}</li>`;
  }).join(""));
  const rel = [];
  const all = new Set(sp.types.map(t => TYPE_META[t].friendly).flat());
  const foe = new Set(sp.types.map(t => TYPE_META[t].fiery).flat());
  [...all].forEach(t => rel.push(`<span class="mini ok">${TN(t)}</span>`));
  html("#insFriends", rel.length ? rel.join("") : `<span class="mini">—</span>`);
  html("#insFoes", [...foe].length ? [...foe].map(t => `<span class="mini bad">${TN(t)}</span>`).join("") : `<span class="mini">—</span>`);
}

function syncHUD() {
  const lv = G.level, key = G.saveKey;
  setTxt("#hudScore", fmt(G.score));
  setTxt("#hudLevelName", levelName(lv));
  setTxt("#hudMode", G.modeName);
  setTxt("#hudPlaced", T("placedCount", G.placed.length));
  setTxt("#hudBest", T("bestScore", fmt(save.best[key] || 0)));
  const pct = Math.round(G.harmony * 100);
  setTxt("#hudHarmony", pct + "%");
  const bar = $("#hudHarmonyBar"); if (bar) { bar.style.width = pct + "%"; bar.style.background = pct >= 75 ? "linear-gradient(90deg,#7fd66a,#b9ef7a)" : pct >= 45 ? "linear-gradient(90deg,#f2c14c,#f7dd8a)" : "linear-gradient(90deg,#e2574c,#f08a6a)"; }
  const cw = $("#hudCombo");
  if (cw) { cw.textContent = "×" + (1 + Math.min(G.combo, 8) * 0.25).toFixed(2); cw.classList.toggle("on", G.combo >= 1); }
  setTxt("#hudComboN", G.combo ? T("comboN", G.combo) : T("noCombo"));
  if (lv.stars) {
    const done = G.score >= lv.stars[0];
    html("#hudTarget", `${T("wTarget")} <b>${fmt(lv.stars[0])}</b>${lv.stars[2] ? ` · ${T("wThreeStar")} ${fmt(lv.stars[2])}` : ""} ${done ? "✅" : ""}`);
  } else html("#hudTarget", T("endlessTarget"));
  const modEl = $("#hudMod");
  if (modEl) { const m = MODS[lv.mod]; modEl.innerHTML = m ? `${m.icon} ${I18N.modName(lv.mod)}${I18N.lang === "zh" ? "：" : ": "}<span>${I18N.modDesc(lv.mod)}</span>` : ""; modEl.style.display = m ? "" : "none"; }
  const fEl = $("#hudField");
  if (fEl) {
    const ft = fieldType();
    if (ft) { const M = TYPE_META[ft]; fEl.innerHTML = T("fieldLine", TN(ft), TN(ft), SC.field); fEl.style.display = ""; fEl.style.background = rgba(M.c, 0.16); }
    else fEl.style.display = "none";
  }
  const u = $("#btnUndo"); if (u) { u.querySelector("b").textContent = G.undos; u.disabled = G.undos <= 0 || !G.history.length || G.over; }
  const mb = $("#btnMute"); if (mb) mb.textContent = SFX.muted ? "🔇" : "🔊";
  const ub = $("#btnMusic"); if (ub) ub.classList.toggle("off", !SFX.musicOn);
  updateInspector();
}

/* ---------- 弹窗 ---------- */
let modalShowSeq = 0;
function openModal(title, body) {
  const m = $("#modal"); if (!m) return;
  setTxt("#mTitle", title); html("#mBody", body);
  const seq = ++modalShowSeq;
  /* 内容先完成布局与首帧栅格化、隔一帧再入场：卡片 transform 动画若和
     #mBody 大内容栅格化抢跑，真机全屏合成路径上内容区会闪帧 */
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (seq === modalShowSeq) m.classList.add("show");
  }));
  document.body.classList.add("modal-open"); // 暂停背景动画，避免开/关弹窗时背景闪烁
}
function closeModal() {
  modalShowSeq++; // 取消尚未执行的入场（防止 open→close 竞态下弹窗延迟出现）
  const m = $("#modal"); if (m) m.classList.remove("show");
  document.body.classList.remove("modal-open");
  G.modalKind = null;
}
/* 语言切换后重绘当前弹窗 */
function rerenderModal() {
  const k = G.modalKind;
  if (k === "help") showHelp();
  else if (k === "levels") showLevels();
  else if (k === "dex") showDex();
  else if (k === "dexdetail") showDexDetail(G.modalArg, true);
  else if (k === "result") showResult(G.modalArgs[0], G.modalArgs[1]);
  else if (k === "intro") showIntro();
}

function showHelp() {
  G.modalKind = "help";
  const sep = I18N.lang === "zh" ? "、" : ", ";
  const rows = Object.keys(TYPE_META).map(k => {
    const M = TYPE_META[k];
    const fr = M.friendly.map(t => TN(t)).join(sep) || "—";
    const fi = M.fiery.map(t => TN(t)).join(sep) || "—";
    return `<div class="typerow"><span class="chip type" style="background:${M.c}">${TN(k)}</span><span class="mini ok">${T("wFriendly")} ${fr}</span><span class="mini bad">${T("wFiery")} ${fi}</span></div>`;
  }).join("");
  openModal(T("helpTitle"), `
  <div class="help">
    <p class="lead">${T("helpLead")}</p>
    <ol class="rule">
      <li>${T("helpRule1")}</li>
      <li>${T("helpRule2")}</li>
      <li>${T("helpRule3")}</li>
      <li>${T("helpRule4", SC.harm, SC.clash)}</li>
      <li>${T("helpRule5", SC.field)}</li>
      <li>${T("helpRule6", SC.chainMin, SC.chainEach)}</li>
      <li>${T("helpRule7")}</li>
      <li>${T("helpRule8")}</li>
      <li>${T("helpRule9")}</li>
    </ol>
    <h4>${T("helpTypeTable")}</h4>
    <div class="typegrid">${rows}</div>
    <p class="mut">${T("helpMut")}</p>
  </div>`);
}
function showLevels() {
  G.modalKind = "levels";
  const cards = LEVELS.map(l => {
    const key = "L" + l.id, locked = l.id > (save.unlocked || 1);
    const st = save.stars[key] || 0, best = save.best[key] || 0;
    return `<button class="lv ${locked ? "locked" : ""}" ${locked ? "" : `data-act="start" data-level="${l.id}"`}>
      <div class="lvtop"><span class="lvn">${l.id}</span><span class="stars">${"★".repeat(st)}${"☆".repeat(3 - st)}</span></div>
      <div class="lvname">${levelName(l)}</div><div class="lvsub">${levelSub(l)}</div>
      <div class="lvfoot"><span>${l.w}×${l.h}</span><span>${T("speciesCount", l.pool.length)}</span><span>${T("wTarget")} ${fmt(l.target)}</span></div>
      <div class="lvbest">${best ? T("bestScore", fmt(best)) : (locked ? T("lvLocked") : T("lvUntouched"))}</div>
    </button>`;
  }).join("");
  const dlocale = I18N.lang === "zh" ? "zh-CN" : I18N.lang;
  openModal(T("levelsTitle"), `<div class="lvgrid">${cards}</div>
    <div class="rowbtns">
      <button class="btn ghost" data-act="endless">${T("btnEndless")}</button>
      <button class="btn ghost" data-act="daily">${T("btnDaily")} ${new Date().toLocaleDateString(dlocale)}</button>
    </div>`);
}
function showDex() {
  G.modalKind = "dex";
  const seen = G.seen;
  const cells = SPECIES.map(s => `
    <button class="dex ${seen.has(s.id) ? "" : "unknown"}" data-act="dexdetail" data-id="${s.id}">
      <img src="${Blocks.srcFor(s)}" alt="" loading="lazy" width="56" height="56" />
      <span>${seen.has(s.id) ? spName(s) : T("dexUnknown")}</span>
      <i style="color:${TYPE_META[s.types[0]].c}">●●</i>
    </button>`).join("");
  openModal(T("dexTitle", seen.size, SPECIES.length), `<div class="dexgrid">${cells}</div>`);
}
function showDexDetail(id, skipCry) {
  const s = BY_ID[id]; if (!s) return;
  const reRender = G.modalKind === "dexdetail" && G.modalArg === id;
  G.modalKind = "dexdetail"; G.modalArg = id;
  if (!skipCry && !reRender) SFX.cry(s);
  const fr = [...new Set(s.types.map(t => TYPE_META[t].friendly).flat())];
  const foe = [...new Set(s.types.map(t => TYPE_META[t].fiery).flat())];
  openModal(`${spName(s)} · #${String(s.id).padStart(3, "0")}`, `
    <div class="detail">
      <img class="big ${Blocks.has(s.id) ? "blocky" : ""}" src="${Blocks.srcFor(s)}" alt="" />
      <div class="dinfo">
        <div class="drow">${s.types.map(typeChip).join("")}</div>
        <p class="mut">${s.en} · ${T("dexCells", SHAPES[s.shape].length, s.shape)} · ${bulkName(bulkOf(s))}</p>
        <h4>${T("insFriendly")}</h4><div>${fr.map(t => `<span class="mini ok">${TN(t)}</span>`).join("") || "—"}</div>
        <h4>${T("insFoes")}</h4><div>${foe.map(t => `<span class="mini bad">${TN(t)}</span>`).join("") || "—"}</div>
        <button class="btn ghost" data-act="cry" data-id="${s.id}">${T("btnCry")}</button>
      </div>
    </div>`);
}
function showResult(stars, prevBest) {
  G.modalKind = "result"; G.modalArgs = [stars, prevBest];
  const key = G.saveKey, best = save.best[key] || 0;
  const rec = G.score > prevBest;
  const lv = G.level;
  openModal(lv.endless ? T("overTitle") : (stars ? T("clearTitle") : T("overTitle")), `
    <div class="result">
      <div class="stars">${[0, 1, 2].map(i => `<span class="${i < stars ? "on" : ""}">${i < stars ? "★" : "☆"}</span>`).join("")}</div>
      <div class="rrow"><span>${T("wScoreRow")}</span><b class="big">${fmt(G.score)}</b></div>
      <div class="rrow"><span>${rec ? T("newRecord") : T("wBest")}</span><b>${fmt(best)}</b></div>
      <div class="rrow"><span>${T("wPlacedRow")}</span><b>${T("placedCount", G.placed.length)}</b></div>
      <div class="rrow"><span>${T("maxComboRow")}</span><b>${T("comboVal", (1 + Math.min(G.maxCombo, 8) * 0.25).toFixed(2), G.maxCombo)}</b></div>
      <div class="rrow"><span>${T("bestHarmonyRow")}</span><b>${Math.round(G.bestHarmony * 100)}%</b></div>
      ${lv.stars && !rec ? `<p class="mut">${T("nextStarGap", fmt(Math.max(0, lv.stars[Math.min(stars, 2)] - G.score)))}</p>` : ""}
      <div class="rowbtns">
        <button class="btn" data-act="restart">${T("btnAgain")}</button>
        ${lv.id && stars > 0 && lv.id < LEVELS.length ? `<button class="btn primary" data-act="start" data-level="${lv.id + 1}">${T("btnNextLevel")}</button>` : ""}
        <button class="btn" data-act="share">${T("btnShare")}</button>
        <button class="btn ghost" data-act="levels">${T("btnLevelsShort")}</button>
      </div>
      <p class="mut">${T("resultMut", G.placed.length ? new Set(G.placed.map(p => p.sp.id)).size : 0, G.seen.size, SPECIES.length)}</p>
    </div>`);
  if (stars) for (let i = 0; i < stars; i++) setTimeout(() => SFX.star(i), 300 + i * 260);
}

/* =====================================================================
   结算分享卡：Canvas 生成 1200×630 卡片（OG 卡风格 + 本局数据）。
   移动端系统分享（Web Share API 带图），桌面端存 PNG / 复制文案。
   ===================================================================== */
let _shareUrl = null;
function shareFile() {
  const vert = (G._shareOrient === "vert");
  return new File([G._shareBlob], "pokemino" + (vert ? "_vertical" : "") + ".png", { type: "image/png" });
}
function shareStars(stars) { return stars > 0 ? "★".repeat(stars) + "☆".repeat(Math.max(0, 3 - stars)) : ""; }
function shareMode() { try { return levelName(G.level); } catch (e) { return G.modeName || "Pokémino"; } }
function shareTextStr(stars) {
  return T("shareText", shareMode(), fmt(G.score), stars ? " " + shareStars(stars) : "", location.origin + location.pathname);
}
/* 卡面只摆积木皮肤玩具（软胶皮肤是程序化绘制、没有位图）：
   按本局 raw 贡献取前 6 只去重，不足用积木御三家补齐。 */
function collectShareToys() {
  const seen = new Map();
  for (const p of G.placed) if (Blocks.has(p.sp.id) && !seen.has(p.sp.id)) seen.set(p.sp.id, p.raw || 0);
  const ids = [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e[0]);
  for (const id of [25, 1, 4, 7, 133, 39]) { if (ids.length >= 6) break; if (Blocks.has(id) && !ids.includes(id)) ids.push(id); }
  return ids;
}
function loadImg(src) {
  return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
}
function sRrect(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

/* 背景 + 装饰圆（横竖版共用） */
function shareBg(g, W, H) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#fffaf2"); grad.addColorStop(1, "#fcecd4");
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(232,168,56,.10)";
  const circles = W > H ? [[1120, 60, 150], [80, 560, 120], [640, 620, 90]]
                         : [[1160, 110, 190], [70, 1580, 160], [640, 1640, 110]];
  for (const [cx, cy, r] of circles) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
}

/* 绿色地垫 + 格网 + 玩具（slots: [列, 行, 目标尺寸]） */
function shareMat(g, mx, my, mw, mh, cols, rows, slots, ids, imgs) {
  const pad = 16;
  g.fillStyle = "#60a860";
  sRrect(g, mx, my, mw, mh, 34); g.fill();
  g.strokeStyle = "#488a48"; g.lineWidth = 4; g.stroke();
  const cw = (mw - pad * 2) / cols, ch = (mh - pad * 2) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    g.fillStyle = (r + c) % 2 ? "#7ec87a" : "#74be70";
    sRrect(g, mx + pad + c * cw + 4, my + pad + r * ch + 4, cw - 8, ch - 8, 16); g.fill();
  }
  ids.forEach((id, i) => {
    const im = imgs[i], sl = slots[i]; if (!im || !sl) return;
    const ratio = sl[2] / Math.max(im.naturalWidth, im.naturalHeight);
    const w = im.naturalWidth * ratio, h = im.naturalHeight * ratio;
    const x = mx + pad + sl[0] * cw + (cw - w) / 2;
    const y = my + pad + sl[1] * ch + (ch - h) / 2 - 10;
    g.save();
    try { g.filter = "blur(6px)"; } catch (e) {}
    g.fillStyle = "rgba(60,35,20,.30)";
    g.beginPath(); g.ellipse(x + w / 2, y + h - 6, w * 0.36, 10, 0, 0, 7); g.fill();
    g.restore();
    g.filter = "none";
    g.drawImage(im, x, y, w, h);
  });
}

/* 新纪录徽章（贴在模式名右侧），返回绘制完成 */
function shareRecBadge(g, rec, modeW, x, y, font, cjkFont, txt) {
  if (!rec) return;
  const t = T("newRecord").replace(/[^\p{L}\p{N} !·]/gu, "").trim();
  g.font = font;
  const tw = g.measureText(t).width;
  const fpx = parseInt((font.match(/(\d+)px/) || [0, 24])[1], 10);
  const h = Math.round(fpx * 1.75);
  g.fillStyle = "rgba(240,169,58,.16)";
  sRrect(g, x, y, tw + 32, h, h / 2); g.fill();
  g.strokeStyle = "rgba(240,169,58,.7)"; g.lineWidth = 2; g.stroke();
  g.fillStyle = "#c07f16"; g.fillText(t, x + 16, y + h * 0.68);
}

/* 数据徽章条，返回占用宽度；maxW 为可用宽度上限，超出时自动缩字号、仍超出再折行（多语言长文案防溢出） */
function shareChips(g, x, y, fs, hh, cjkFont, maxW) {
  const mult = (1 + Math.min(G.maxCombo || 0, 8) * 0.25).toFixed(2);
  const chips = [fmt(G.placed.length) + " " + T("cardPlaced"), "×" + mult + " " + T("cardCombo"), Math.round((G.bestHarmony || 0) * 100) + "% " + T("cardHarmony")];
  const measure = f => chips.map(t => { g.font = "700 " + f + "px " + cjkFont; return g.measureText(t).width + f * 1.4; });
  const rowTotal = (ws, f) => ws.reduce((a, w) => a + w, 0) + f * 0.45 * (ws.length - 1);
  let size = fs, height = hh;
  if (maxW && rowTotal(measure(fs), fs) > maxW) {
    size = fs * 0.85; height = hh * 0.92;
    if (maxW && rowTotal(measure(size), size) > maxW) { size = fs * 0.74; height = hh * 0.85; }
  }
  const ws = measure(size);
  /* 贪心折行：单行仍放不下才换行 */
  const rows = []; let row = [], w = 0;
  ws.forEach((cw, i) => {
    if (maxW && row.length && w + size * 0.45 + cw > maxW) { rows.push(row); row = []; w = 0; }
    row.push(i);
    w += row.length === 1 ? cw : size * 0.45 + cw;
  });
  rows.push(row);
  let cy = y, used = 0;
  for (const r of rows) {
    let cx = x;
    for (const i of r) {
      const cw = ws[i];
      g.fillStyle = "rgba(255,255,255,.92)";
      sRrect(g, cx, cy, cw, height, height / 2); g.fill();
      g.strokeStyle = "rgba(120,90,70,.18)"; g.lineWidth = 2; g.stroke();
      g.fillStyle = "#7a6459"; g.fillText(chips[i], cx + size * 0.72, cy + height * 0.67);
      cx += cw + size * 0.45;
    }
    used = Math.max(used, cx - x);
    cy += height + size * 0.4;
  }
  return used;
}

/* 网址药丸（居中或靠左） */
function shareUrlPill(g, y, fs, hh, sansFont, center) {
  const url = "wangzhongliang.github.io/pokemino";
  g.font = "600 " + fs + "px " + sansFont;
  const uw = g.measureText(url).width;
  const px = center ? Math.max(0, (g.canvas.width - uw - fs * 1.7) / 2) : 82;
  g.fillStyle = "rgba(255,255,255,.92)";
  sRrect(g, px, y, uw + fs * 1.7, hh, hh / 2); g.fill();
  g.strokeStyle = "rgba(120,90,70,.18)"; g.stroke();
  g.fillStyle = "#7a6459"; g.fillText(url, px + fs * 0.85, y + hh * 0.68);
}

async function drawShareCard(ids, imgs, stars, rec, portrait) {
  const W = portrait ? 1242 : 1200, H = portrait ? 1660 : 630;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const SANS = "-apple-system,'Helvetica Neue',Arial,sans-serif";
  const CJK = "'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif";
  const INK = "#3b2c26";
  shareBg(g, W, H);
  g.textBaseline = "alphabetic";

  const mode = shareMode();
  if (portrait) {
    /* ---- 竖版 3:4（小红书/Story）---- */
    g.fillStyle = INK;
    g.font = "700 128px " + SANS;
    g.fillText("Pokémino", 80, 210);
    g.font = "600 52px " + CJK;
    const modeW = g.measureText(mode).width;
    g.fillText(mode, 84, 306);
    shareRecBadge(g, rec, modeW, 84 + modeW + 24, 258, "800 30px " + CJK, CJK);
    if (stars > 0) {
      g.font = "600 70px " + SANS;
      const sOn = "★".repeat(stars), sOff = "☆".repeat(3 - stars);
      g.fillStyle = "#f0a93a"; g.fillText(sOn, 84, 408);
      g.fillStyle = "#dcccb8"; g.fillText(sOff, 84 + g.measureText(sOn).width + 6, 408);
    }
    g.font = "900 230px " + SANS; g.fillStyle = INK;
    g.fillText(fmt(G.score), 74, 660);
    shareChips(g, 84, 726, 30, 58, CJK, 1074);
    shareMat(g, 80, 856, 1082, 640, 4, 3,
      [[0, 0, 270], [2, 0, 280], [1, 1, 250], [3, 1, 260], [0, 2, 235], [2, 2, 245]], ids, imgs);
    shareUrlPill(g, 1546, 28, 50, SANS, true);
  } else {
    /* ---- 横版 1200×630（OG 卡同款）---- */
    g.fillStyle = INK;
    g.font = "700 92px " + SANS;
    g.fillText("Pokémino", 78, 190);
    g.font = "600 38px " + CJK;
    const modeW = g.measureText(mode).width;
    g.fillText(mode, 82, 250);
    shareRecBadge(g, rec, modeW, 82 + modeW + 20, 216, "800 24px " + CJK, CJK);
    if (stars > 0) {
      g.font = "600 52px " + SANS;
      const sOn = "★".repeat(stars), sOff = "☆".repeat(3 - stars);
      g.fillStyle = "#f0a93a"; g.fillText(sOn, 82, 326);
      g.fillStyle = "#dcccb8"; g.fillText(sOff, 82 + g.measureText(sOn).width + 4, 326);
    }
    /* 分数防重叠：极端大分数时自动缩字号（横版右侧是绿地垫，可用宽 542px） */
    let sfs = 138;
    g.font = "900 " + sfs + "px " + SANS;
    while (sfs > 84 && g.measureText(fmt(G.score)).width > 530) { sfs -= 6; g.font = "900 " + sfs + "px " + SANS; }
    g.fillStyle = INK;
    g.fillText(fmt(G.score), 78, 478);
    shareChips(g, 82, 510, 25, 48, CJK, 514);
    shareUrlPill(g, 576, 24, 40, SANS, false);
    shareMat(g, 620, 84, 512, 462, 5, 4,
      [[0, 0, 190], [1, 1, 170], [2, 0, 175], [3, 1, 165], [1, 2, 150], [3, 2, 160]], ids, imgs);
  }
  return c;
}

async function openSharePreview() {
  const last = G.lastResult || { stars: 0, prevBest: 0, rec: false };
  const ids = collectShareToys();
  const imgs = await Promise.all(ids.map(id => loadImg("assets/blocks/" + id + "_" + BY_ID[id].en + ".webp")));
  /* 方向完全由当前屏幕宽高比决定：竖屏 → 竖版 3:4，横屏 → 横版 OG 卡 */
  const portrait = window.innerHeight > window.innerWidth;
  const canvas = await drawShareCard(ids, imgs, last.stars, last.rec, portrait);
  const blob = await new Promise(r => canvas.toBlob(r, "image/png"));
  if (!blob) return;
  if (_shareUrl) URL.revokeObjectURL(_shareUrl);
  _shareUrl = URL.createObjectURL(blob);
  G._shareBlob = blob;
  G._shareOrient = portrait ? "vert" : "land";
  let canSys = false;
  try { canSys = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [shareFile()] })); } catch (e) {}
  openModal(T("shareTitle"), `
    <div class="shareprev">
      <img src="${_shareUrl}" alt="Pokémino result card" />
      <div class="rowbtns">
        ${canSys ? `<button class="btn primary" data-act="shareGo">${T("btnShareSys")}</button>` : ""}
        <button class="btn" data-act="shareSave">${T("btnShareSave")}</button>
        <button class="btn ghost" data-act="shareCopy">${T("btnShareCopy")}</button>
        <button class="btn ghost" data-act="shareBack">${T("btnBack")}</button>
      </div>
      <p class="mut">${T("shareHint")}</p>
    </div>`);
}

function showIntro() {
  G.modalKind = "intro";
  const coarse = window.matchMedia && window.matchMedia("(hover:none) and (pointer:coarse)").matches;
  openModal("Pokémino", coarse ? `
    <div class="help">
      <p class="lead">${T("introLeadTouch")}</p>
      <p class="mut">${T("introMutTouch")}</p>
      <div class="rowbtns"><button class="btn primary" data-act="close">${T("btnStart")}</button>
      <button class="btn ghost" data-act="help">${T("btnFullRules")}</button></div>
    </div>` : `
    <div class="help">
      <p class="lead">${T("introLeadDesk")}</p>
      <ul class="rule">
        <li>${T("introList1")}</li>
        <li>${T("introList2")}</li>
        <li>${T("introList3", SC.chainMin)}</li>
      </ul>
      <p class="mut">${T("introMutDesk")}</p>
      <div class="rowbtns"><button class="btn primary" data-act="close">${T("btnStart")}</button>
      <button class="btn ghost" data-act="help">${T("btnFullRules")}</button></div>
    </div>`);
}

/* =====================================================================
   输入
   ===================================================================== */
function localPt(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function slotAt(x, y) {
  for (let i = 0; i < L.slots.length; i++) { const s = L.slots[i]; if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return i; }
  return -1;
}
function placedAt(x, y) {
  const gx = Math.floor((x - L.matX) / L.cell), gy = Math.floor((y - L.matY) / L.cell);
  if (gx < 0 || gy < 0 || gx >= G.bw || gy >= G.bh) return null;
  return pieceAt(gx, gy);
}
function rotatePiece(p, dir) {
  /* 朝向不变量：cells 恒等于对基础形状施加 ρ^rot ∘ μ^flip（ρ=顺时针90°，μ=水平镜像）。
     顺时针旋转只让 rot +1；镜像翻转 flip 且 rot 取补（μ∘ρ^k = ρ^-k∘μ），
     这样绘制时能用 (rot, flip) 还原朝向，让积木形象跟着方块一起转。 */
  if (dir > 0) { p.cells = rotCells(p.cells); p.rot = (p.rot + 1) % 4; }
  else { p.cells = flipCells(p.cells); p.rot = (4 - p.rot) % 4; p.flip = !p.flip; }
  SFX.rotate();
  if (G.drag) updateDragTarget();
}
function rotateActive(dir) {
  /* 按钮入口：优先转手里拖着的，其次转悬停的（鼠标），再退回到触屏最后点按选中的，
     最后才回到第一只待放的——这样移动端第 2、3 只也能被翻转/旋转按钮作用 */
  if (G.drag) { rotatePiece(G.drag.piece, dir); return; }
  let i = G.hoverQueue;
  if (i < 0 || !G.queue[i]) i = G.touchQueue;
  if (i < 0 || !G.queue[i]) i = G.queue.findIndex(q => q);
  if (i >= 0 && G.queue[i]) rotatePiece(G.queue[i], dir);
}
function updateDragTarget() {
  const d = G.drag; if (!d) return;
  const bb = bbox(d.piece.cells), cell = L.cell;
  const px = d.px, py = d.py - (d.lift || 14);
  const fx = px - bb.w * cell / 2, fy = py - bb.h * cell / 2;
  const inside = px > L.matX - cell * 0.45 && px < L.matX + L.matW + cell * 0.45 &&
    py > L.matY - cell * 0.45 && py < L.matY + L.matH + cell * 0.45;
  if (!inside) { d.gx = null; d.gy = null; d.res = { ok: false, reason: "" }; d.preview = null; return; }
  d.gx = Math.round((fx - L.matX) / cell); d.gy = Math.round((fy - L.matY) / cell);
  d.res = canPlace(d.piece, d.gx, d.gy);
  d.preview = d.res.ok ? previewGain(d.piece, d.gx, d.gy) : null;
}

cv.addEventListener("contextmenu", e => e.preventDefault());
cv.addEventListener("pointerdown", e => {
  SFX.unlock();
  const { x, y } = localPt(e);
  if (e.button === 2) {
    if (G.drag) rotatePiece(G.drag.piece, 1);
    else if (G.hoverQueue >= 0 && G.queue[G.hoverQueue]) rotatePiece(G.queue[G.hoverQueue], 1);
    return;
  }
  if (G.over || G.drag) return; // 已在拖拽中时忽略第二根手指，避免互相抢
  const si = slotAt(x, y);
  if (si >= 0 && G.queue[si]) {
    const p = G.queue[si];
    G.touchQueue = si; // 记住最后触碰的槽位：翻转/旋转按钮的作用目标（触屏无 hover）
    const touch = e.pointerType !== "mouse";
    G.drag = { piece: p, slot: si, px: x, py: y, gx: null, gy: null, res: { ok: false },
      lift: touch ? Math.max(44, L.cell * 0.85) : 14,
      pid: e.pointerId, x0: x, y0: y, t0: performance.now(), moved: false };
    SFX.pick(); SFX.cry(p.sp);
    updateDragTarget(); updateInspector();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { }
    return;
  }
  const p = placedAt(x, y);
  if (p) {
    G.selected = p.uid; SFX.cry(p.sp);
    p.sq.vy -= 2.2; p.sq.sx = 1.12; p.sq.sy = 0.9;
    burst(fxPos(p).x, fxPos(p).top, "note", 3, "#fff");
    updateInspector();
  } else { G.selected = null; updateInspector(); }
});
window.addEventListener("pointermove", e => {
  const dg = G.drag;
  if (dg && e.pointerId !== dg.pid) return;
  const { x, y } = localPt(e);
  if (dg) { dg.px = x; dg.py = y; if (Math.hypot(x - dg.x0, y - dg.y0) > 9) dg.moved = true; updateDragTarget(); return; }
  const si = G.over ? -1 : slotAt(x, y);
  if (si !== G.hoverQueue) {
    G.hoverQueue = si;
    if (si >= 0) SFX.hover();
    updateInspector();
  }
  cv.style.cursor = si >= 0 ? "grab" : (placedAt(x, y) ? "pointer" : "default");
});
window.addEventListener("pointerup", e => {
  const d = G.drag; if (!d || e.pointerId !== d.pid) return;
  G.drag = null;
  const isTap = !d.moved && performance.now() - d.t0 < 400 && e.pointerType !== "mouse";
  if (isTap) { rotatePiece(d.piece, 1); updateInspector(); return; } // 触屏：点按待放宝可梦＝旋转
  if (e.pointerType !== "mouse") G.hoverQueue = -1;
  if (d.gx != null && d.res.ok) placePiece(d.piece, d.slot, d.gx, d.gy);
  else {
    SFX.invalid();
    if (d.res.reason) toast(d.res.reason);
    else if (d.gx != null) toast(T("toastNoRoom"));
    d.piece.sq.sx = 1.15; d.piece.sq.sy = 0.85;
  }
  updateInspector();
});
window.addEventListener("pointercancel", e => {
  const d = G.drag; if (!d || e.pointerId !== d.pid) return;
  G.drag = null; updateInspector();
});
window.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "escape") { if (G.drag) { G.drag.piece.sq.sx = 1.15; G.drag = null; updateInspector(); } else closeModal(); return; }
  if (document.querySelector("#modal.show") && k !== "h" && k !== "l" && k !== "d") return;
  if (k === "r") { if (G.drag) rotatePiece(G.drag.piece, 1); else if (G.hoverQueue >= 0 && G.queue[G.hoverQueue]) rotatePiece(G.queue[G.hoverQueue], 1); }
  else if (k === "f") { if (G.drag) rotatePiece(G.drag.piece, -1); else if (G.hoverQueue >= 0 && G.queue[G.hoverQueue]) rotatePiece(G.queue[G.hoverQueue], -1); }
  else if (k === "u") undo();
  else if (k === "m") toggleMute();
  else if (k === "h") showHelp();
  else if (k === "l") showLevels();
  else if (k === "d") showDex();
  else if (k === " " && G.over) { restart(); e.preventDefault(); }
});

/* ---------- 按钮 ---------- */
function toggleMute() { SFX.setMuted(!SFX.muted); if (!SFX.muted) SFX.unlock(); persist(); syncHUD(); toast(SFX.muted ? T("toastMuted") : T("toastUnmuted")); }
function restart() { startLevel(G.level, { seed: Math.floor(Math.random() * 1e9), daily: G.daily }); }
function toggleFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) { if (req) req.call(el); }
    else if (exit) exit.call(document);
  } catch (err) { /* iOS 不支持元素全屏：单屏布局已自适应 */ }
}
const FS_ICON_ENTER = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`;
const FS_ICON_EXIT = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M16 3v3a2 2 0 0 0 2 2h3"/><path d="M8 21v-3a2 2 0 0 0-2-2H3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>`;
document.addEventListener("fullscreenchange", () => {
  const b = $("#btnFull");
  if (b) { b.innerHTML = document.fullscreenElement ? FS_ICON_EXIT : FS_ICON_ENTER; b.classList.toggle("on", !!document.fullscreenElement); }
  document.body.classList.toggle("fs", !!document.fullscreenElement); // 全屏时遮罩去淡入（安卓真机闪帧规避）
});
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) { if (e.target.id === "modal") closeModal(); return; }
  const act = el.dataset.act;
  SFX.unlock();
  if (act === "start") { const lv = LEVELS[+el.dataset.level - 1]; if (lv) startLevel(lv); }
  else if (act === "endless") startLevel(Object.assign({}, ENDLESS, { name: "", sub: "" }));
  else if (act === "daily") { const d = new Date().toLocaleDateString("sv-SE"); startLevel(Object.assign({}, ENDLESS, { name: "", sub: d, w: 8, h: 8 }), { seed: [...d].reduce((a, c) => a * 31 + c.charCodeAt(0), 7), daily: true }); }
  else if (act === "restart") restart();
  else if (act === "levels") showLevels();
  else if (act === "dex") showDex();
  else if (act === "help") showHelp();
  else if (act === "close") closeModal();
  else if (act === "undo") undo();
  else if (act === "mute") toggleMute();
  else if (act === "music") { SFX.setMusic(!SFX.musicOn); persist(); syncHUD(); toast(SFX.musicOn ? T("toastMusicOn") : T("toastMusicOff")); }
  else if (act === "lang") { I18N.cycle(); }
  else if (act === "rotate") rotateActive(1);
  else if (act === "flip") rotateActive(-1);
  else if (act === "full") toggleFullscreen();
  else if (act === "cry") SFX.cry(BY_ID[+el.dataset.id]);
  else if (act === "dexdetail") showDexDetail(+el.dataset.id);
  else if (act === "share") openSharePreview();
  else if (act === "shareGo") { try { navigator.share({ files: [shareFile()], text: shareTextStr((G.lastResult || {}).stars || 0) }).catch(() => {}); } catch (e) {} }
  else if (act === "shareSave") { const a = document.createElement("a"); a.href = _shareUrl; a.download = "pokemino_" + G.score + (G._shareOrient === "vert" ? "_vertical" : "") + ".png"; document.body.appendChild(a); a.click(); a.remove(); toast(T("toastSaved")); }
  else if (act === "shareCopy") { const txt = shareTextStr((G.lastResult || {}).stars || 0); if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(() => toast(T("toastCopied")), () => {}); } else { const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast(T("toastCopied")); } catch (e) {} ta.remove(); } }
  else if (act === "shareBack") showResult((G.lastResult || {}).stars || 0, (G.lastResult || {}).prevBest || 0);
});

/* =====================================================================
   主循环
   ===================================================================== */
let lastTs = 0;
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000 || 0.016, 0.001, 0.05); lastTs = ts;
  G.t = ts / 1000;
  stepPhysics(dt);
  /* 弹窗打开时画布停绘：弹窗背后没有逐帧更新的图层，真机全屏合成路径
     不会和 canvas 抢栅格化（#mBody 内容栅格化闪帧的共犯之一）。
     rAF 与 G.t 照常推进，关闭弹窗后恢复无时间跳变。 */
  if (!document.body.classList.contains("modal-open")) draw();
  requestAnimationFrame(frame);
}
function draw() {
  ctx.clearRect(0, 0, L.w, L.h);
  ctx.save();
  if (G.shake > 0.3) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  drawMat();
  const list = [...G.placed].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy) || a.uid - b.uid);
  for (const p of list) {
    const breathe = Math.sin(G.t * 2 + p.phase) * 0.02;
    drawPieceBody(p, L.cell, L.matX + p.gx * L.cell, L.matY + p.gy * L.cell, { sx: p.sq.sx * (1 + breathe), sy: p.sq.sy * (1 - breathe), pivotBottom: true, wob: p.wob.a });
  }
  drawHarmonyLinks();
  drawClashes();
  drawQueue();
  drawDrag();
  drawEffects();
  ctx.restore();
  drawEmptyHint();
}

/* =====================================================================
   启动
   ===================================================================== */
function syncLangBtn() { const el = $("#langCode"); if (el) el.textContent = I18N.LABEL[I18N.lang]; }
function boot() {
  loadSave();
  I18N.applyStatic(); syncLangBtn();
  I18N.onChange(() => {
    I18N.applyStatic(); syncLangBtn(); syncHUD();
    const m = $("#modal");
    if (m && m.classList.contains("show")) rerenderModal();
  });
  G.saveKey = "L1";
  startLevel(LEVELS[0], { seed: Math.floor(Math.random() * 1e9) });
  document.addEventListener("pointerdown", () => { SFX.unlock(); }, { once: true });
  document.addEventListener("keydown", () => { SFX.unlock(); }, { once: true });
  if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(cv.parentElement);
  window.addEventListener("resize", layout);
  requestAnimationFrame(frame);
  setTimeout(warmBlocks, 1200); // 开局 1.2s 后静默预热全部积木皮肤（只跑一次，别放进主循环）
  if (!localStorage.getItem("pokemino.seenIntro")) showIntro();
  syncHUD();
}
if (typeof window !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
}
