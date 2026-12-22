# Pokémino · 宝可梦拼拼乐

[English](README.md) | **简体中文** | [日本語](README.ja.md)

**▶ [在线试玩](https://wangzhongliang.github.io/pokemino/)**

把软乎乎的宝可梦像拼图块一样塞进地垫——但每一只都很挑地方：
暴躁的不能挨吵闹的，怕冷的必须待在边缘，黏人的非要贴住两个伙伴……
塞得越和谐，分越高；踩到雷，它就当场炸毛。

玩法思路参考 [Catomino](https://x.com/IndieGameJoe/status/2127512249484931541)，加上宝可梦属性相克、连击、场地加成与星级关卡。

<p align="center">
  <img src="assets/readme/desktop.png" alt="桌面端" width="544" height="340" />
  &nbsp;&nbsp;<img src="assets/readme/mobile.png" alt="移动端" width="157" height="340" />
</p>

**纯前端 · 零依赖 · 零构建 · 移动端友好 · 中/英/日三语**，任意静态服务器即可运行，天然适配 GitHub Pages。

---

## 技术栈

整个游戏就是一个 `index.html` + 四个原生 JS 文件 + 一份 CSS，没有任何框架、打包器或运行时依赖。

| 模块 | 技术 | 说明 |
|---|---|---|
| 渲染 | **Canvas 2D**（单画布） | 整个游戏画面在一块 `<canvas>` 上绘制：拼图块用二次贝塞尔曲线拟合成"软糖"轮廓（`blobPath`），外加粒子、飘字、屏幕震动、落点预览等特效层；按 `devicePixelRatio` 自适应高分屏 |
| 动效 | **弹簧-阻尼物理** | 每只宝可梦有独立的 squash & stretch 弹簧状态，放置、被点、失败回弹都是"果冻感"的来源 |
| 音频 | **Web Audio API 全程序化合成** | 零音频文件：振荡器 + 噪声缓冲 + LFO 颤音现场合成音效、连击音、背景音乐，每只宝可梦还有自己的"叫声" |
| 输入 | **Pointer Events** | 鼠标 / 触屏 / 手写笔统一走一套指针事件；触屏专门做了拖拽抬升（宝可梦浮在手指上方）、点按旋转、多指防冲突、`pointercancel` 兜底 |
| 布局 | **响应式 + 移动端单屏** | 桌面为侧栏三栏布局；≤620px 自动切成单屏布局（`100dvh` + flex，页面不滚动），工具栏图标化，隐藏次要信息 |
| 全屏 | **Fullscreen API** | 移动端提供进入/退出全屏按钮（内嵌 SVG 图标，规避 Unicode 字形兼容问题），含 `safe-area-inset` 刘海适配 |
| 多语言 | **手写词典模块** | 界面、关卡名、属性名、图鉴名支持 English / 简体中文 / 日本語；首次访问按浏览器语言自动选择，切换后记入 `localStorage`（`js/i18n.js` + `data-i18n` 属性） |
| 存档 | **localStorage** | 关卡解锁、星级、最佳分、静音状态本地持久化 |
| 数据 | **声明式数据驱动** | 51 只宝可梦的物种表、7 种 polyomino 形状、18 属性相克矩阵、12 个关卡与场地词条全部是纯数据（`js/data.js`），加新角色只需加一条数据 |

## 目录结构

```
├── index.html          # 游戏入口
├── blocks.html         # 积木皮肤预览工坊（开发用，可选）
├── styles.css          # 全部样式（含移动端适配）
├── js/
│   ├── data.js         # 物种表 / 形状 / 属性相克 / 关卡（纯数据）
│   ├── i18n.js         # 中/英/日词典与翻译助手
│   ├── audio.js        # WebAudio 合成音效与背景音乐
│   └── game.js         # 游戏主体：渲染、物理、输入、关卡逻辑
└── assets/
    ├── blocks/         # 宝可梦玩具图（轮廓=形状的 polyomino）
    ├── blocks_anim/    # 积木皮肤的待机动画帧
    └── readme/         # 本 README 配图
```

## 本地运行

因为要用 `<img>` 读取本地贴图，直接双击 `index.html`（`file://`）在部分浏览器会被限制，建议起一个静态服务器：

```bash
python3 -m http.server 5173
# 浏览器打开 http://127.0.0.1:5173/
```

任何静态服务器都可以（`npx serve`、`caddy file-server`、VS Code Live Server……），没有构建步骤。

## 免责声明

本项目为非商业的粉丝作品。Pokémon 及相关角色名称、形象均为 Nintendo / Game Freak / The Pokémon Company 的商标与版权内容，本项目与其无任何关联。代码以 MIT 协议开源（见 [LICENSE](LICENSE)），素材的版权归各自权利人所有。
