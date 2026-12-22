/* =====================================================================
   Pokémino · 多语言（i18n）
   支持 English / 简体中文 / 日本語。首次访问按浏览器语言自动选择，
   用户切换后写入 localStorage("pokemino.lang")。
   数据类翻译（属性名 / 体型 / 心情 / 关卡名 / 词条 / 图鉴名）也在这里，
   中文一侧直接回落到 data.js 的 cn 字段。
   ===================================================================== */
const I18N = (() => {
  "use strict";
  const KEY = "pokemino.lang";
  const SUPPORTED = ["en", "zh", "ja"];
  const LABEL = { en: "EN", zh: "中文", ja: "日本語" };

  const D = {
    /* ---------------- English (default) ---------------- */
    en: {
      docTitle: "Pokémino · Pokémon Block Puzzle",
      hudScore: "Score", hudHarmony: "Harmony", hudMult: "Multiplier", hudPlacedLabel: "Placed",
      btnUndo: "Undo", btnLevels: "Levels", btnDex: "Dex", btnHelp: "Help",
      btnFlip: "Flip", btnRotate: "Rotate",
      titleMute: "Mute", titleMusic: "Background music", titleFull: "Fullscreen", titleLang: "Language",
      insEmpty: "Hover over a Pokémon above,<br />or tap one on the mat<br /><span>to see who it gets along with and who it clashes with</span>",
      insNeighbors: "Neighbor scoring", insFriendly: "Friendly types", insFoes: "Rival types",
      tipsTitle: "Controls",
      tipsL1: "<kbd>Drag</kbd> a Pokémon onto the mat",
      tipsL2: "<kbd>R</kbd> rotate · <kbd>F</kbd> flip · <kbd>right-click</kbd> rotate",
      tipsL3: "<kbd>U</kbd> undo · <kbd>M</kbd> mute · <kbd>Space</kbd> restart",
      tipsL4: "<kbd>H</kbd> help · <kbd>L</kbd> levels · <kbd>D</kbd> dex",
      noteHarm: "Gets along with %s", noteClash: "Clashes with %s", noteField: "%s-type field bonus",
      reasonOffMat: "Off the mat", reasonOccupied: "Already occupied", reasonAdjacent: "Must touch an existing Pokémon",
      pactZero: "Harmony Pact: 0",
      comboFloat: "Combo ×%s", healFloat: "Made up +%s", resonanceFloat: "Type Resonance ×%s +%s",
      undoToast: "Undid a placement",
      modeDaily: "Daily Challenge", modeEndless: "Endless", modeLevel: "Level %s", endlessSub: "It ends when nothing fits",
      cellsBulk: "%s cells · %s", fieldPlus: "Field +%s",
      hintDrag: "Drag a Pokémon from above onto the mat", hintAdjacent: "Place it next to friendly neighbors",
      dexNo: "National Dex #%s", dexUnknown: "???",
      ptsNeighbors: "%s pts · %s neighbors", notPlaced: "📦 Not placed yet",
      demandGeneral: "+%s per friendly neighbor, -%s per rival neighbor",
      demandField: "This level is a %s-type field: +%s",
      placedCount: "%s", bestScore: "Best %s", comboN: "%s combo", noCombo: "No combo",
      wTarget: "Target", wThreeStar: "3★", endlessTarget: "Until nothing fits",
      fieldLine: "🏟️ %s-type field: place %s-type for +%s",
      helpTitle: "How to play",
      helpLead: "Drag Pokémon onto the mat — try to place them next to <b>friendly neighbors</b>: <b>type match-ups</b> decide the score.",
      helpRule1: "<b>Drag</b> any of the three above onto the mat; green cells are valid, red are not.",
      helpRule2: "After the first piece, every placement <b>must touch</b> an existing Pokémon.",
      helpRule3: "<kbd>R</kbd> rotate, <kbd>F</kbd> flip (right-click also rotates); <kbd>U</kbd> undo (3 per run).",
      helpRule4: "Each <b>friendly</b> neighbor (same or generating type) gives <b>+%s</b> with a green link; each <b>rival</b> costs <b>-%s</b> with a 💥.",
      helpRule5: "Every level has a <b>field type</b> (see side panel); placing a matching Pokémon adds <b>+%s</b>.",
      helpRule6: "<b>Type Resonance</b>: %s+ friendly neighbors connected in one region award <b>%s × chain length</b>.",
      helpRule7: "While dragging, every touched neighbor shows <b>+ or −</b> live — aim before you drop.",
      helpRule8: "Nobody gets furious → <b>combo</b>, up to ×3; cheering up an annoyed neighbor → <b>Made up +30</b>.",
      helpRule9: "When none of the three fit anymore, the run ends — earn stars by score.",
      helpTypeTable: "Type match-ups", wFriendly: "Friendly", wFiery: "Rival",
      helpMut: "Tap a Pokémon on the mat to hear its cry; the side panel always shows its friendly / rival types.",
      speciesCount: "%s species", lvLocked: "🔒 Clear the previous level first", lvUntouched: "Not attempted",
      levelsTitle: "Select a level", btnEndless: "♾️ Endless", btnDaily: "📅 Daily Challenge",
      dexTitle: "Pokédex · %s/%s discovered", dexCells: "%s-cell piece (%s)",
      btnCry: "🔊 Hear cry",
      overTitle: "Game over", clearTitle: "Level cleared!",
      wScoreRow: "Score", newRecord: "New record 🎉", wBest: "Personal best",
      btnShare: "Share", shareTitle: "Share your result", btnShareSys: "Share…", btnShareSave: "Save PNG", btnShareCopy: "Copy text", btnBack: "Back",
      toastSaved: "Image saved", toastCopied: "Text copied", shareHint: "The card shows your score, stars and the Pokémon you placed.",
      cardPlaced: "placed", cardCombo: "max combo", cardHarmony: "harmony",
      shareText: "I scored %s in Pokémino (%s)%s — can you beat it? %s",
      wPlacedRow: "Placed", maxComboRow: "Best combo", comboVal: "×%s (%s combo)", bestHarmonyRow: "Best harmony",
      nextStarGap: "%s more points for the next star",
      btnAgain: "Play again", btnNextLevel: "Next level →", btnLevelsShort: "Levels",
      resultMut: "You met %s Pokémon this run · Dex %s/%s",
      toastNoRoom: "No room here", toastMuted: "Muted", toastUnmuted: "Sound on",
      toastMusicOn: "Music on", toastMusicOff: "Music off",
      introLeadDesk: "A Pokémon take on Catomino: <b>squishy Pokémon</b> get stuffed onto a mat like puzzle pieces — <b>friendly types</b> score, <b>rival types</b> cost.",
      introList1: "💚 Friendly neighbors score, 🔥 rivals cost points and spark",
      introList2: "🏟️ Every level has a field type; matching Pokémon get a bonus",
      introList3: "🔗 %s+ friendly pieces connected → big Type Resonance bonus",
      introMutDesk: "Drag the Pokémon above to start. R rotates, F flips, U undoes.",
      introLeadTouch: "Drag <b>squishy Pokémon</b> onto the mat — friendly neighbors score, rivals cost.",
      introMutTouch: "Tap a piece in the queue to select &amp; rotate it — the rotate / flip buttons act on the highlighted piece.",
      btnStart: "Start placing →", btnFullRules: "Full rules"
    },
    /* ---------------- 简体中文 ---------------- */
    zh: {
      docTitle: "Pokémino · 宝可梦拼拼乐",
      hudScore: "得分", hudHarmony: "和谐度", hudMult: "倍率", hudPlacedLabel: "已放下",
      btnUndo: "撤销", btnLevels: "关卡", btnDex: "图鉴", btnHelp: "规则",
      btnFlip: "翻转", btnRotate: "旋转",
      titleMute: "静音", titleMusic: "背景音乐", titleFull: "全屏", titleLang: "语言",
      insEmpty: "把鼠标放到上方的宝可梦上<br />或点一只地垫上的宝可梦<br /><span>看看它和谁合拍、和谁相克</span>",
      insNeighbors: "邻居算分", insFriendly: "合拍属性", insFoes: "天敌属性",
      tipsTitle: "操作",
      tipsL1: "<kbd>拖动</kbd> 上方宝可梦到地垫",
      tipsL2: "<kbd>R</kbd> 旋转 · <kbd>F</kbd> 翻转 · <kbd>右键</kbd> 旋转",
      tipsL3: "<kbd>U</kbd> 撤销 · <kbd>M</kbd> 静音 · <kbd>空格</kbd> 重开",
      tipsL4: "<kbd>H</kbd> 规则 · <kbd>L</kbd> 关卡 · <kbd>D</kbd> 图鉴",
      noteHarm: "和 %s 合拍", noteClash: "和 %s 属性相克", noteField: "%s属性场地加成",
      reasonOffMat: "超出地垫了", reasonOccupied: "这里已经有宝可梦了", reasonAdjacent: "要和已有的宝可梦挨着放",
      pactZero: "和谐公约 0 分",
      comboFloat: "连击 ×%s", healFloat: "和解 +%s", resonanceFloat: "属性共鸣 ×%s +%s",
      undoToast: "撤销了一次放置",
      modeDaily: "每日挑战", modeEndless: "无尽模式", modeLevel: "第 %s 关", endlessSub: "放不下的那一刻结束",
      cellsBulk: "%s 格 · %s", fieldPlus: "场地+%s",
      hintDrag: "把上方的宝可梦拖到地垫上", hintAdjacent: "放在合拍的邻居旁边",
      dexNo: "全国图鉴 #%s", dexUnknown: "？？？",
      ptsNeighbors: "%s 分 · %s 个邻居", notPlaced: "📦 还没放下来",
      demandGeneral: "贴到合拍邻居旁每个 +%s，相克邻居每个 -%s",
      demandField: "本关是%s属性场地，落下它 +%s",
      placedCount: "%s 只", bestScore: "最佳 %s", comboN: "%s 连击", noCombo: "无连击",
      wTarget: "目标", wThreeStar: "三星", endlessTarget: "放到放不下为止",
      fieldLine: "🏟️ %s属性场地：放%s系 +%s",
      helpTitle: "怎么玩",
      helpLead: "把上方的宝可梦拖进地垫，尽量放在<b>合拍的邻居</b>旁边——<b>属性关系</b>决定得分。",
      helpRule1: "<b>拖动</b>上方三只中的任意一只到地垫上；绿色格子可以放，红色不行。",
      helpRule2: "放置后必须<b>和已有的宝可梦挨着</b>（第一只随便放）。",
      helpRule3: "按 <kbd>R</kbd> 旋转、<kbd>F</kbd> 翻转、<kbd>右键</kbd> 也能旋转；<kbd>U</kbd> 撤销（每局 3 次）。",
      helpRule4: "挨着<b>合拍</b>属性（同属性或相生）每个邻居 <b>+%s</b>，两只之间画绿线；挨着<b>相克</b>属性每个 <b>-%s</b> 并冒 💥。",
      helpRule5: "每关有<b>场地属性</b>（见右侧面板），放上对应属性的宝可梦额外 <b>+%s</b>。",
      helpRule6: "<b>属性共鸣</b>：%s 只以上合拍邻居连成一片，额外拿 <b>%s × 链条长度</b> 分。",
      helpRule7: "拖动时会在贴到的每个邻居旁实时显示 <b>+ 还是 -</b>，看准了再松手。",
      helpRule8: "没有谁炸毛 → <b>连击</b>，倍率最高 ×3；把不爽的家伙哄好 → <b>和解 +30</b>。",
      helpRule9: "三只都放不下时本局结束，按分数拿星星。",
      helpTypeTable: "属性相克表", wFriendly: "合拍", wFiery: "相克",
      helpMut: "点地垫上的宝可梦可以听它的叫声；右侧面板随时显示它的合拍 / 天敌属性。",
      speciesCount: "%s 种", lvLocked: "🔒 先通关上一关", lvUntouched: "未挑战",
      levelsTitle: "关卡选择", btnEndless: "♾️ 无尽模式", btnDaily: "📅 今日挑战",
      dexTitle: "宝可梦图鉴 · %s/%s 已认识", dexCells: "%s 格拼图块（%s）",
      btnCry: "🔊 听叫声",
      overTitle: "本局结束", clearTitle: "关卡通关！",
      wScoreRow: "得分", newRecord: "新纪录 🎉", wBest: "历史最佳",
      btnShare: "分享成绩", shareTitle: "分享成绩", btnShareSys: "系统分享", btnShareSave: "保存图片", btnShareCopy: "复制文案", btnBack: "返回",
      toastSaved: "图片已保存", toastCopied: "文案已复制", shareHint: "卡片包含你的得分、星级和本局放置的宝可梦。",
      cardPlaced: "放置", cardCombo: "最大连击", cardHarmony: "和谐度",
      shareText: "我在 Pokémino「%s」拿了 %s 分%s，来挑战我：%s",
      wPlacedRow: "放下", maxComboRow: "最高连击", comboVal: "×%s（%s 连）", bestHarmonyRow: "最佳和谐度",
      nextStarGap: "距离下一颗星还差 %s",
      btnAgain: "再来一次", btnNextLevel: "下一关 →", btnLevelsShort: "关卡",
      resultMut: "本局认识了 %s 只宝可梦，图鉴进度 %s/%s",
      toastNoRoom: "这里放不下", toastMuted: "已静音", toastUnmuted: "声音开啦",
      toastMusicOn: "背景音乐开", toastMusicOff: "背景音乐关",
      introLeadDesk: "参考 Catomino 的思路做的宝可梦版：<b>软乎乎的宝可梦</b>像拼图块一样往地垫里塞，<b>属性合拍</b>就加分、<b>属性相克</b>就扣分。",
      introList1: "💚 合拍邻居加分，🔥 相克邻居扣分还冒火花",
      introList2: "🏟️ 每关有场地属性，放上对应系有额外加成",
      introList3: "🔗 %s 只以上合拍连成片 → 属性共鸣大连奖",
      introMutDesk: "拖动上方的宝可梦开始。按 R 旋转，F 翻转，U 撤销。",
      introLeadTouch: "把<b>软乎乎的宝可梦</b>拖进地垫，放在<b>合拍的邻居</b>旁边加分，相克扣分。",
      introMutTouch: "点按待放的宝可梦即可选中并旋转；底部的旋转/翻转按钮对高亮选中的那只生效。",
      btnStart: "开始摆放 →", btnFullRules: "看完整规则"
    },
    /* ---------------- 日本語 ---------------- */
    ja: {
      docTitle: "Pokémino · ポケモンブロックパズル",
      hudScore: "スコア", hudHarmony: "調和度", hudMult: "倍率", hudPlacedLabel: "設置数",
      btnUndo: "戻す", btnLevels: "レベル", btnDex: "図鑑", btnHelp: "ルール",
      btnFlip: "反転", btnRotate: "回転",
      titleMute: "ミュート", titleMusic: "BGM", titleFull: "全画面", titleLang: "言語",
      insEmpty: "上のポケモンにカーソルを合わせる<br />またはマット上のポケモンをタップ<br /><span>相性いい子・苦手な子が見られる</span>",
      insNeighbors: "隣接スコア", insFriendly: "相性◎タイプ", insFoes: "相性×タイプ",
      tipsTitle: "操作方法",
      tipsL1: "<kbd>ドラッグ</kbd> 上部のポケモンをマットへ",
      tipsL2: "<kbd>R</kbd> 回転 · <kbd>F</kbd> 反転 · <kbd>右クリック</kbd> 回転",
      tipsL3: "<kbd>U</kbd> 戻す · <kbd>M</kbd> ミュート · <kbd>Space</kbd> やり直し",
      tipsL4: "<kbd>H</kbd> ルール · <kbd>L</kbd> レベル · <kbd>D</kbd> 図鑑",
      noteHarm: "%sと相性◎", noteClash: "%sと相性×", noteField: "%sタイプ場地ボーナス",
      reasonOffMat: "マットの外です", reasonOccupied: "ここに既にポケモンがいます", reasonAdjacent: "既存のポケモンに隣接が必要",
      pactZero: "平和条約 0点",
      comboFloat: "コンボ ×%s", healFloat: "和解 +%s", resonanceFloat: "タイプ共鳴 ×%s +%s",
      undoToast: "一手戻しました",
      modeDaily: "デイリーチャレンジ", modeEndless: "エンドレス", modeLevel: "レベル %s", endlessSub: "置けなくなったら終了",
      cellsBulk: "%s マス · %s", fieldPlus: "場地+%s",
      hintDrag: "上のポケモンをマットへドラッグ", hintAdjacent: "相性◎の隣接の近くに置こう",
      dexNo: "全国図鑑 #%s", dexUnknown: "？？？",
      ptsNeighbors: "%s点 · 隣接%s", notPlaced: "📦 まだ置いていません",
      demandGeneral: "相性◎の隣接のそれぞれ +%s、相性×の隣接のそれぞれ -%s",
      demandField: "今レベルは%sタイプ場地：置いて +%s",
      placedCount: "%s匹", bestScore: "ベスト %s", comboN: "%sコンボ", noCombo: "コンボなし",
      wTarget: "ゴール", wThreeStar: "3つ星", endlessTarget: "置けなくなったら終了",
      fieldLine: "🏟️ %sタイプ場地：%sタイプを置いて +%s",
      helpTitle: "遊び方",
      helpLead: "ポケモンをマットへドラッグ——<b>相性◎の隣接</b>の近くに置こう。<b>タイプ相性</b>がスコアを決めます。",
      helpRule1: "上の3匹から1匹を<b>ドラッグ</b>してマットへ；緑のマスは置けて、赤はダメ。",
      helpRule2: "1匹目以降は<b>既存のポケモンに隣接</b>が必要。",
      helpRule3: "<kbd>R</kbd> 回転・<kbd>F</kbd> 反転（右クリックも回転）；<kbd>U</kbd> 戻す（1回につき3回まで）。",
      helpRule4: "<b>相性◎</b>の隣接は1つごとに <b>+%s</b>（緑の線）；<b>相性×</b>の隣接は1つごとに <b>-%s</b>（💥）。",
      helpRule5: "各レベルに<b>場地タイプ</b>あり（脇のパネル参照）：該当タイプを置いて <b>+%s</b>。",
      helpRule6: "<b>タイプ共鳴</b>：%s匹以上の相性◎が連続すると <b>%s × 連鎖の長さ</b> 点。",
      helpRule7: "ドラッグ中は隣接ごとに <b>+</b> か <b>−</b> がリアルタイム表示——確認してから離そう。",
      helpRule8: "誰も機嫌を損ねなければ <b>コンボ</b>（最大×3）；不機嫌を機嫌直せば <b>和解 +30</b>。",
      helpRule9: "3匹とも置けなくなったら終了——スコアで星を獲得。",
      helpTypeTable: "タイプ相性表", wFriendly: "相性◎", wFiery: "相性×",
      helpMut: "マット上のポケモンをタップすると叫声が聞ける；脇のパネルに相性◎／×タイプを常時表示。",
      speciesCount: "%s種", lvLocked: "🔒 前のレベルをクリアしてね", lvUntouched: "未挑戦",
      levelsTitle: "レベル選択", btnEndless: "♾️ エンドレス", btnDaily: "📅 デイリーチャレンジ",
      dexTitle: "ポケモン図鑑 · %s/%s 発見", dexCells: "%s マスのピース（%s）",
      btnCry: "🔊 叫声を聞く",
      overTitle: "ゲーム終了", clearTitle: "レベルクリア！",
      wScoreRow: "スコア", newRecord: "新記録 🎉", wBest: "自己ベスト",
      btnShare: "スコアをシェア", shareTitle: "結果をシェア", btnShareSys: "シェア…", btnShareSave: "PNG 保存", btnShareCopy: "テキストをコピー", btnBack: "戻る",
      toastSaved: "画像を保存しました", toastCopied: "コピーしました", shareHint: "カードにはスコア・星・配置したポケモンが入ります。",
      cardPlaced: "配置", cardCombo: "最大コンボ", cardHarmony: "調和度",
      shareText: "Pokéminoで「%s」%sスコア%s、挑戦してみて：%s",
      wPlacedRow: "設置数", maxComboRow: "最大コンボ", comboVal: "×%s（%sコンボ）", bestHarmonyRow: "最高調和度",
      nextStarGap: "次の星まであと %s",
      btnAgain: "もう一回", btnNextLevel: "次のレベル →", btnLevelsShort: "レベル",
      resultMut: "今回は %s 匹に会った · 図鑑 %s/%s",
      toastNoRoom: "ここには置けない", toastMuted: "ミュートしました", toastUnmuted: "サウンドオン",
      toastMusicOn: "BGMオン", toastMusicOff: "BGMオフ",
      introLeadDesk: "Catomino をモデルにしたポケモン版：<b>ぷにぷにのポケモン</b>をパズルピースとしてマットに詰めます。<b>相性◎</b>で加点、<b>相性×</b>で減点。",
      introList1: "💚 相性◎の隣接で加点、🔥 相性×は減点で火花",
      introList2: "🏟️ 各レベルに場地タイプ：該当タイプでボーナス",
      introList3: "🔗 %s匹以上の相性◎が連続 → タイプ共鳴で大量ボーナス",
      introMutDesk: "上のポケモンをドラッグしてスタート。R 回転、F 反転、U 戻す。",
      introLeadTouch: "<b>ぷにぷにのポケモン</b>をマットへドラッグ——相性◎の隣接で加点、相性×で減点。",
      introMutTouch: "キューのポケモンをタップで選択＆回転。下の回転・反転ボタンはハイライトされた子に効きます。",
      btnStart: "置いてみる →", btnFullRules: "詳しいルール"
    }
  };

  /* ---------- 数据类翻译 ---------- */
  D.en.types = { normal: "Normal", fire: "Fire", water: "Water", grass: "Grass", electric: "Electric", ice: "Ice", fighting: "Fighting", poison: "Poison", ground: "Ground", flying: "Flying", psychic: "Psychic", bug: "Bug", rock: "Rock", ghost: "Ghost", dragon: "Dragon", dark: "Dark", steel: "Steel", fairy: "Fairy" };
  D.ja.types = { normal: "ノーマル", fire: "ほのお", water: "みず", grass: "くさ", electric: "でんき", ice: "こおり", fighting: "かくとう", poison: "どく", ground: "じめん", flying: "ひこう", psychic: "エスパー", bug: "むし", rock: "いわ", ghost: "ゴースト", dragon: "ドラゴン", dark: "あく", steel: "はがね", fairy: "妖精" };
  D.en.bulk = { s: "Tiny", m: "Medium", l: "Bulky", xl: "Giant" };
  D.ja.bulk = { s: "ちいさい", m: "なか型", l: "おおきめ", xl: "きょだい" };
  D.en.moods = { happy: "Ecstatic", ok: "OK", annoyed: "Annoyed", furious: "Furious" };
  D.ja.moods = { happy: "最高きぶん", ok: "ふつう", annoyed: "いらいら", furious: "むかかち" };
  D.en.levels = {
    1: { name: "Pallet Town Lawn", sub: "Say hello to everyone" },
    2: { name: "Slowpoke Pond", sub: "Water types thrive here" },
    3: { name: "Power Plant", sub: "Electric types get the field bonus" },
    4: { name: "Leafy Jungle", sub: "Grass and bug are best friends" },
    5: { name: "Ember Kitchen", sub: "Fire types, watch out for water" },
    6: { name: "Haunted Night Woods", sub: "Ghost types love the gloom" },
    7: { name: "Rocky Trail", sub: "Rock types love solid ground" },
    8: { name: "Fairy Garden", sub: "Fairy types light up the garden" },
    9: { name: "Fighting Dojo", sub: "Fighting types train here daily" },
    10: { name: "Dragon Cave", sub: "Big guys need big space" },
    11: { name: "Legendary Altar", sub: "All giants here" },
    12: { name: "Master Mix", sub: "Every Pokémon joined in" }
  };
  D.ja.levels = {
    1: { name: "トウキタウンの草原", sub: "まずはみんなに会いにいこう" },
    2: { name: "ヤドンの池畔", sub: "みずタイプ居やすいよ" },
    3: { name: "発電所", sub: "でんきタイプは場地ボーナス" },
    4: { name: "草の密林", sub: "くさ・むしタイプは仲間" },
    5: { name: "炎の台所", sub: "ほのおタイプはみずに注意" },
    6: { name: "暗やみの森", sub: "ゴーストタイプ限定の雰囲気" },
    7: { name: "岩の山道", sub: "いわタイプ居ごこちいい" },
    8: { name: "妖精の花園", sub: "妖精タイプが花園を照らす" },
    9: { name: "かくとう道場", sub: "かくとうタイプ日日特訓" },
    10: { name: "ドラゴンの洞くつ", sub: "大きい子は広い場所が要る" },
    11: { name: "伝説の祭壇", sub: "きょだいタイプずらみ" },
    12: { name: "マスター混合戦", sub: "ぜんいんしゅうごう" }
  };
  D.en.mods = {
    gentle: { name: "Peace Treaty", desc: "Clash penalties halved" },
    grumpyAge: { name: "Clash Era", desc: "Clash ×1.5, Harmony ×1.3" },
    harmonyPact: { name: "Resonance Pact", desc: "Harmony bonus ×2" }
  };
  D.ja.mods = {
    gentle: { name: "平和条約", desc: "相性×の減点が半分" },
    grumpyAge: { name: "衝突の時代", desc: "相性× ×1.5、相性◎ ×1.3" },
    harmonyPact: { name: "共鳴協定", desc: "相性◎ボーナス ×2" }
  };
  /* 日文图鉴名（data.js 只有中/英） */
  D.ja.names = {
    1: "フシギダネ", 4: "ヒトカゲ", 7: "ゼニガメ", 25: "ピカチュウ", 35: "ピッピ", 39: "プリン",
    54: "コダック", 58: "ガーディ", 66: "ワンリキー", 69: "マダツボミ", 74: "イシツブテ", 77: "ポニータ",
    79: "ヤドン", 92: "ゴース", 95: "イワーク", 100: "ビルリン", 104: "カルナ", 113: "ラッキー",
    114: "モンジャラ", 116: "タッツー", 125: "エレブー", 126: "ブーバー", 129: "コイキング",
    130: String.fromCharCode(0x30AE, 0x30E3, 0x30E9, 0x30C9, 0x30B9), 131: "ラプラス", 132: "メタモン", 133: "イーブイ",
    137: "ポリゴン", 143: "カビゴン", 147: "ミニリュウ", 152: "チコリータ", 155: "ヒノアラシ",
    158: "ワニノコ", 165: "ヨルノズク", 172: "ピチュー", 173: "ピィ", 183: "マリル",
    185: "ウソッキー", 187: "ハネッコ", 194: "ウリムー", 195: "ヌマーザ", 198: "ヤミカラス",
    200: "ムウマ", 202: "ソーナンス", 206: "ノコッチ", 211: "ハリーセン", 212: "ハサミーム",
    218: "マグマッグ", 220: "ウリボー", 249: "ルギア", 250: "ホウオウ"
  };

  /* ---------- 状态 ---------- */
  let lang = detect();
  const listeners = [];
  function detect() {
    try { const s = localStorage.getItem(KEY); if (s && SUPPORTED.indexOf(s) >= 0) return s; } catch (e) { }
    const nav = String((typeof navigator !== "undefined" && navigator.language) || "en").toLowerCase();
    if (nav.indexOf("zh") === 0) return "zh";
    if (nav.indexOf("ja") === 0) return "ja";
    return "en";
  }

  function T(k) {
    const a = Array.prototype.slice.call(arguments, 1);
    let s = (D[lang] && D[lang][k]);
    if (s == null) s = D.en[k];
    if (s == null) return k;
    return String(s).replace(/%s/g, () => a.shift());
  }
  function TN(k) {
    const cn = (typeof TYPE_META !== "undefined" && TYPE_META[k]) ? TYPE_META[k].cn : k;
    if (lang === "zh") return cn;
    return (D[lang].types && D[lang].types[k]) || D.en.types[k] || cn;
  }
  function spName(sp) {
    if (!sp) return "";
    if (lang === "zh") return sp.cn;
    if (lang === "en") return sp.en;
    return D.ja.names[sp.id] || sp.en;
  }
  function bulkName(k) {
    if (lang === "zh") return (typeof BULK_CN !== "undefined" && BULK_CN[k]) || k;
    return (D[lang].bulk && D[lang].bulk[k]) || D.en.bulk[k] || k;
  }
  function moodName(m) {
    if (!m) return "";
    if (lang === "zh") return m.cn;
    const d = D[lang].moods;
    return (d && d[m.key]) || m.cn;
  }
  function levelName(lv) {
    if (!lv) return "";
    if (lv.endless) return (typeof G !== "undefined" && G && G.daily) ? T("modeDaily") : T("modeEndless");
    const d = D[lang].levels && D[lang].levels[lv.id];
    return d ? d.name : lv.name;
  }
  function levelSub(lv) {
    if (!lv) return "";
    if (lv.endless) return lv.sub || T("endlessSub");
    const d = D[lang].levels && D[lang].levels[lv.id];
    return d ? d.sub : lv.sub;
  }
  function modInfo(k, field) {
    if (typeof MODS === "undefined" || !MODS[k]) return "";
    if (lang === "zh") return MODS[k][field];
    const d = D[lang].mods && D[lang].mods[k];
    return d ? d[field] : MODS[k][field];
  }
  function modName(k) { return modInfo(k, "name"); }
  function modDesc(k) { return modInfo(k, "desc"); }

  function applyStatic() {
    if (typeof document === "undefined") return;
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = T(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = T(el.dataset.i18nHtml); });
    document.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = T(el.dataset.i18nTitle); });
    if (document.documentElement) document.documentElement.lang = lang === "zh" ? "zh-CN" : lang;
    if (typeof document !== "undefined") document.title = T("docTitle");
  }
  function setLang(l) {
    if (SUPPORTED.indexOf(l) < 0 || l === lang) return;
    lang = l;
    try { localStorage.setItem(KEY, l); } catch (e) { }
    listeners.forEach(fn => { try { fn(l); } catch (e) { } });
  }
  function cycle() {
    const next = SUPPORTED[(SUPPORTED.indexOf(lang) + 1) % SUPPORTED.length];
    setLang(next);
    return lang;
  }
  function onChange(fn) { listeners.push(fn); }

  return {
    T, TN, spName, bulkName, moodName, levelName, levelSub, modName, modDesc,
    applyStatic, setLang, cycle, onChange, LABEL,
    get lang() { return lang; }
  };
})();
