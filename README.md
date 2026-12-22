# Pokémino · Pokémon Block Puzzle

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

**▶ [Play online](https://wangzhongliang.github.io/pokemino/)**

Squishy Pokémon, packed onto a mat like puzzle pieces — but every one of them is picky
about where it sits: the grumpy one can't stand rowdy neighbors, the cold-sensitive one
insists on the edge, the clingy one refuses to be two cells away from a friend…
The more harmonious the placement, the higher the score; step on a landmine and it
flops an angry fit on the spot.

Gameplay inspired by [Catomino](https://x.com/IndieGameJoe/status/2127512249484931541),
plus Pokémon type match-ups, combos, field bonuses and star-rated levels.

<p align="center">
  <img src="assets/readme/desktop.png" alt="Desktop" width="544" height="340" />
  &nbsp;&nbsp;<img src="assets/readme/mobile.png" alt="Mobile" width="157" height="340" />
</p>

**Pure frontend · zero dependencies · zero build · mobile friendly · English / 中文 / 日本語** —
runs from any static file server, and works out of the box on GitHub Pages.

---

## Tech stack

The whole game is one `index.html` + four vanilla JS files + one stylesheet.
No framework, no bundler, no runtime dependencies.

| Area | Technology | Notes |
|---|---|---|
| Rendering | **Canvas 2D** (single canvas) | The entire game is drawn on one `<canvas>`: pieces are fitted into "gummy" outlines with quadratic Bézier curves (`blobPath`), on top of which sit particles, floating score text, screen shake and drop-preview layers; crisp on high-DPI screens via `devicePixelRatio` |
| Motion | **Spring–damper physics** | Every Pokémon has its own squash & stretch spring state — placement, taps and failed drops all get that jelly wobble for free |
| Audio | **100% procedural Web Audio API** | Zero audio files: oscillators + noise buffers + LFO vibrato synthesize SFX, combo tones and background music on the fly; every Pokémon even has its own synthesized "cry" |
| Input | **Pointer Events** | Mouse / touch / pen through one unified pointer pipeline; touch gets a dedicated drag-lift (the piece floats above your finger), tap-to-rotate, multi-touch arbitration and a `pointercancel` safety net |
| Layout | **Responsive + single-screen mobile** | Desktop uses a sidebar three-column layout; at ≤620px it switches to a single-screen layout (`100dvh` + flex, the page never scrolls), the toolbar collapses to icons and secondary info is hidden |
| Fullscreen | **Fullscreen API** | Mobile enter/exit fullscreen button with inline SVG icons (Unicode glyphs render inconsistently), plus `safe-area-inset` notch handling |
| i18n | **Hand-rolled dictionary module** | English / 简体中文 / 日本語 for the UI, level names, types and dex entries; auto-detects the browser language, remembers your choice in `localStorage` (`js/i18n.js` + `data-i18n` attributes) |
| Persistence | **localStorage** | Level unlocks, star ratings, best scores and mute state persist locally |
| Data | **Declarative, data-driven** | 51 Pokémon species, 7 polyomino shapes, an 18-type matchup matrix, 12 levels and field modifiers are all pure data (`js/data.js`) — adding a new character means adding one record |

## Directory structure

```
├── index.html          # game entry
├── blocks.html         # block-skin preview workshop (dev tool, optional)
├── styles.css          # all styles (including mobile adaptation)
├── js/
│   ├── data.js         # species / shapes / type chart / levels (pure data)
│   ├── i18n.js         # EN / ZH / JA dictionaries + helpers
│   ├── audio.js        # WebAudio-synthesized SFX & background music
│   └── game.js         # game core: rendering, physics, input, level logic
└── assets/
    ├── blocks/         # Pokémon toys (silhouette = polyomino shape)
    ├── blocks_anim/    # idle animation frames for block skins
    └── readme/         # screenshots for this README
```

## Run locally

Because the game loads textures via `<img>`, opening `index.html` directly (`file://`)
is blocked by some browsers — serve it with any static server instead:

```bash
python3 -m http.server 5173
# then open http://127.0.0.1:5173/
```

Any static server works (`npx serve`, `caddy file-server`, VS Code Live Server, …).
There is no build step.

## License & disclaimer

This is a non-commercial fan project. Pokémon and its characters are trademarks and
copyrighted works of Nintendo / Game Freak / The Pokémon Company; this project is not
affiliated with them in any way. The code is released under the MIT license (see
[LICENSE](LICENSE)); artwork rights belong to their respective owners.
