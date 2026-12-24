/* =====================================================================
   音频：全部用 WebAudio 现场合成，每只宝可梦有自己的"叫声"
   ===================================================================== */
const SFX = (() => {
  let ac = null, master = null, musicBus = null, noiseBuf = null, started = false;
  let muted = false, musicOn = true, musicTimer = null, chordIdx = 0;

  function ensure() {
    if (typeof window === "undefined") return null;
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
        master = ac.createGain(); master.gain.value = 0.85; master.connect(ac.destination);
        musicBus = ac.createGain(); musicBus.gain.value = 0.0; musicBus.connect(master);
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      }
      if (ac.state === "suspended") ac.resume();
    } catch (e) { ac = null; }
    return ac;
  }

  function osc(o) {
    if (!ensure()) return;
    const t0 = ac.currentTime + (o.delay || 0);
    const g = ac.createGain(), v = ac.createOscillator();
    v.type = o.type || "sine";
    v.frequency.setValueAtTime(Math.max(20, o.f), t0);
    if (o.f2) v.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + (o.dur || 0.16));
    if (o.vib) { // 颤音，让叫声更像生物
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = o.vib; lg.gain.value = o.vibDepth || 18;
      lfo.connect(lg); lg.connect(v.frequency); lfo.start(t0); lfo.stop(t0 + (o.dur || 0.16) + 0.05);
    }
    const vol = (o.vol == null ? 0.18 : o.vol) * (muted ? 0 : 1);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + (o.atk || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.16));
    let node = v;
    if (o.filter) {
      const bp = ac.createBiquadFilter(); bp.type = "lowpass"; bp.frequency.value = o.filter;
      v.disconnect(); node.connect(bp); node = bp;
    }
    node.connect(g); g.connect(o.bus || master);
    v.start(t0); v.stop(t0 + (o.dur || 0.16) + 0.05);
  }

  function noise(o) {
    if (!ensure()) return;
    const t0 = ac.currentTime + (o.delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = o.type || "bandpass"; f.frequency.value = o.f || 800; f.Q.value = o.q || 1;
    const g = ac.createGain();
    const vol = (o.vol == null ? 0.1 : o.vol) * (muted ? 0 : 1);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.12));
    src.connect(f); f.connect(g); g.connect(o.bus || master);
    src.start(t0); src.stop(t0 + (o.dur || 0.12) + 0.02);
  }

  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];

  const api = {
    unlock() { ensure(); if (ac && !started) { started = true; if (musicOn) api.music(true); } },
    get muted() { return muted; },
    setMuted(v) { muted = !!v; if (musicBus && ac) musicBus.gain.setTargetAtTime(muted || !musicOn ? 0 : 0.13, ac.currentTime, 0.2); },
    setMusic(v) {
      musicOn = !!v;
      if (musicOn) { ensure(); api.music(true); }
      else if (ac) api.music(false); // 停音量同时清掉 music setInterval，别让它一直造振荡器节点
    },
    get musicOn() { return musicOn; },

    /* 每只宝可梦的叫声：由 [基频, 波形, 音符数] 决定，有独特的抑扬顿挫 */
    cry(sp) {
      if (!sp) return;
      const [f, type, n] = sp.cry;
      const hash = sp.id * 2654435761 % 1000 / 1000;
      const up = hash > 0.5;
      for (let i = 0; i < n; i++) {
        const wob = Math.sin((i + hash * 3) * 1.7) * 0.16;
        const mul = up ? 1 + i * 0.09 + wob : 1 - i * 0.07 + wob;
        osc({ f: f * mul, f2: f * mul * (up ? 1.12 : 0.88), type, dur: 0.13 + hash * 0.06, vol: 0.13, delay: i * 0.1, vib: 7 + hash * 6, vibDepth: 10 + hash * 22, filter: 3200 });
      }
      noise({ f: 1800, vol: 0.02, dur: 0.08 });
    },

    hover() { osc({ f: 1180, type: "triangle", dur: 0.045, vol: 0.035 }); },
    pick() { osc({ f: 520, f2: 760, type: "triangle", dur: 0.09, vol: 0.09 }); },
    rotate() { osc({ f: 900, f2: 1300, type: "square", dur: 0.05, vol: 0.05 }); noise({ f: 2600, vol: 0.02, dur: 0.05 }); },
    place() {
      osc({ f: 300, f2: 140, type: "sine", dur: 0.16, vol: 0.19 });
      noise({ f: 420, type: "lowpass", vol: 0.1, dur: 0.11 });
      osc({ f: 640, f2: 520, type: "triangle", dur: 0.07, vol: 0.05, delay: 0.03 });
    },
    squish() { osc({ f: 220, f2: 340, type: "sine", dur: 0.1, vol: 0.06 }); },
    invalid() {
      osc({ f: 150, type: "sawtooth", dur: 0.09, vol: 0.11 });
      osc({ f: 118, type: "sawtooth", dur: 0.11, vol: 0.1, delay: 0.1 });
      noise({ f: 300, type: "lowpass", vol: 0.05, dur: 0.14 });
    },
    happy(step) {
      const root = 523.25;
      [0, 2, 4].forEach((s, i) => osc({ f: root * Math.pow(2, SCALE[(step + i + 2) % SCALE.length] / 12), type: "sine", dur: 0.2, vol: 0.09, delay: i * 0.055 }));
    },
    angry() {
      osc({ f: 210, f2: 120, type: "square", dur: 0.22, vol: 0.1, filter: 900 });
      osc({ f: 320, f2: 180, type: "sawtooth", dur: 0.18, vol: 0.05, delay: 0.04, filter: 1200 });
    },
    combo(n) {
      const root = 440 * Math.pow(2, Math.min(n, 8) / 12);
      [0, 4, 7, 12].forEach((s, i) => osc({ f: root * Math.pow(2, s / 12), type: "triangle", dur: 0.26, vol: 0.075, delay: i * 0.045 }));
    },
    reconcile() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => osc({ f, type: "sine", dur: 0.5, vol: 0.07, delay: i * 0.05 })); },
    sparkle() { for (let i = 0; i < 4; i++) osc({ f: 1400 + i * 620, type: "sine", dur: 0.14, vol: 0.05, delay: i * 0.05 }); },
    star(i) { [784, 988, 1319][Math.min(i, 2)] && osc({ f: [784, 988, 1319][Math.min(i, 2)], type: "triangle", dur: 0.42, vol: 0.11, delay: i * 0.18 }); },
    over() { [523.25, 466.16, 392, 311.13].forEach((f, i) => osc({ f, type: "sine", dur: 0.55, vol: 0.1, delay: i * 0.17, filter: 2000 })); },
    levelUp() { [523, 659, 784, 1047, 1319].forEach((f, i) => osc({ f, type: "triangle", dur: 0.4, vol: 0.1, delay: i * 0.1 })); },

    /* 环境音乐：柔和的和弦垫 + 八音盒点缀 */
    music(on) {
      if (!ensure()) return;
      musicBus.gain.setTargetAtTime(on && !muted ? 0.13 : 0, ac.currentTime, 0.6);
      if (!on) { clearInterval(musicTimer); musicTimer = null; return; }
      if (musicTimer) return;
      const prog = [[261.63, 329.63, 392.0], [220.0, 277.18, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
      const tick = () => {
        const ch = prog[chordIdx++ % prog.length];
        ch.forEach((f, i) => osc({ f: f / 2, type: "triangle", dur: 3.4, vol: 0.05, delay: i * 0.02, filter: 700, bus: musicBus }));
        for (let i = 0; i < 3; i++) {
          if (Math.random() < 0.55) osc({ f: ch[Math.floor(Math.random() * 3)] * (Math.random() < 0.4 ? 4 : 2), type: "sine", dur: 0.9, vol: 0.035, delay: Math.random() * 1.5, bus: musicBus });
        }
      };
      tick(); musicTimer = setInterval(tick, 3400);
    }
  };
  return api;
})();
