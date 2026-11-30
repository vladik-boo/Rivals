/* Audio module: every sound is synthesized in code (no audio files).
   Global: window.GameAudio. See src/audio/README.md for the API.
   synth(): pure JS, renders mono Float32Array samples (unit-tested in Node).
   create(): WebAudio front-end with cached buffers and positional 3D audio. */
(function(){
'use strict';

const TAU = Math.PI * 2;

// Deterministic PRNG so every build sounds the same.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

// Topology-preserving state-variable filter; cutoff may change every sample.
function svf() {
  let ic1 = 0, ic2 = 0;
  return (x, fc, q, sr) => {
    const g = Math.tan(Math.PI * Math.min(fc, sr * 0.45) / sr);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return { lp: v2, bp: v1, hp: x - k * v1 - v2 };
  };
}

const expEnv = (t, tau) => Math.exp(-t / tau);
const atk = (t, a) => (t < a ? t / a : 1);
const lerpExp = (a, b, p) => a * Math.pow(b / a, Math.min(1, Math.max(0, p)));
const sat = (x, d) => Math.tanh(x * d) / Math.tanh(d);

// Allocate a buffer of `dur` seconds and fill it with f(t, i).
function render(sr, dur, f) {
  const n = Math.ceil(sr * dur), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = f(i / sr, i);
  return out;
}

// Cheap reverb tail: a few feedback comb filters (Schroeder-style).
function addTail(buf, sr, mix, decay) {
  const delays = [0.0297, 0.0371, 0.0411, 0.0437].map((d) => Math.round(d * sr));
  const fb = delays.map((d) => Math.pow(0.001, d / sr / decay));
  const lines = delays.map((d) => new Float32Array(d));
  const idx = delays.map(() => 0);
  const lpState = delays.map(() => 0);
  for (let i = 0; i < buf.length; i++) {
    let wet = 0;
    for (let c = 0; c < delays.length; c++) {
      const y = lines[c][idx[c]];
      lpState[c] = lpState[c] * 0.4 + y * 0.6; // damping
      lines[c][idx[c]] = buf[i] + lpState[c] * fb[c];
      idx[c] = (idx[c] + 1) % delays[c];
      wet += y;
    }
    buf[i] += (wet / delays.length) * mix;
  }
  return buf;
}

// Fade the last few ms to avoid clicks, then normalize to `peak`.
function finish(buf, sr, peak = 0.9) {
  const fade = Math.min(buf.length, Math.round(sr * 0.01));
  for (let i = 0; i < fade; i++) buf[buf.length - 1 - i] *= i / fade;
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
  if (m > 0) { const g = peak / m; for (let i = 0; i < buf.length; i++) buf[i] *= g; }
  return buf;
}

// --- Generic gunshot ----------------------------------------------------
// crack: bright transient; body: band-passed noise sweeping down;
// thump: pitched-down sine kick; tail: dark noise + reverb.
function gun(sr, p) {
  const r = rng(p.seed), f1 = svf(), f2 = svf(), f3 = svf();
  let ph = 0;
  const out = render(sr, p.dur, (t) => {
    const n = r();
    const crack = f1(n, 6000, 0.8, sr).hp * expEnv(t, p.crack) * 1.2;
    const bodyF = lerpExp(p.bodyHi, p.bodyLo, t / (p.dur * 0.5));
    const body = f2(n, bodyF, 1.2, sr).bp * expEnv(t, p.body) * 2.2;
    const tf = lerpExp(p.thumpHi, p.thumpLo, t / 0.08);
    ph += TAU * tf / sr;
    const thump = Math.sin(ph) * expEnv(t, p.thump) * p.thumpAmt * atk(t, 0.001);
    const tail = f3(n, lerpExp(1800, 300, t / p.dur), 0.7, sr).lp * expEnv(t, p.tail) * p.tailAmt;
    return sat(crack + body + thump + tail, p.drive);
  });
  if (p.verb) addTail(out, sr, p.verb, p.verbDecay || 0.8);
  return finish(out, sr);
}

const W = {
  rifle: (sr) => gun(sr, { seed: 11, dur: 0.45, crack: 0.006, bodyHi: 3200, bodyLo: 700, body: 0.03, thumpHi: 180, thumpLo: 55, thump: 0.05, thumpAmt: 0.9, tail: 0.12, tailAmt: 0.5, drive: 2.2, verb: 0.35, verbDecay: 0.6 }),
  smg: (sr) => gun(sr, { seed: 12, dur: 0.22, crack: 0.004, bodyHi: 4200, bodyLo: 1200, body: 0.018, thumpHi: 220, thumpLo: 90, thump: 0.03, thumpAmt: 0.6, tail: 0.05, tailAmt: 0.35, drive: 2.0, verb: 0.2, verbDecay: 0.4 }),
  revolver: (sr) => gun(sr, { seed: 18, dur: 0.55, crack: 0.007, bodyHi: 3000, bodyLo: 600, body: 0.04, thumpHi: 170, thumpLo: 50, thump: 0.06, thumpAmt: 1.0, tail: 0.15, tailAmt: 0.55, drive: 2.6, verb: 0.4, verbDecay: 0.8 }),
  pistol: (sr) => gun(sr, { seed: 13, dur: 0.32, crack: 0.005, bodyHi: 3800, bodyLo: 900, body: 0.025, thumpHi: 200, thumpLo: 70, thump: 0.035, thumpAmt: 0.7, tail: 0.07, tailAmt: 0.35, drive: 1.8, verb: 0.3, verbDecay: 0.5 }),
  shotgun: (sr) => gun(sr, { seed: 14, dur: 0.8, crack: 0.01, bodyHi: 2400, bodyLo: 350, body: 0.06, thumpHi: 140, thumpLo: 40, thump: 0.12, thumpAmt: 1.3, tail: 0.25, tailAmt: 0.8, drive: 3.0, verb: 0.4, verbDecay: 0.9 }),
  sniper: (sr) => {
    // Supersonic crack plus a long rolling echo.
    const b = gun(sr, { seed: 15, dur: 1.4, crack: 0.004, bodyHi: 5000, bodyLo: 600, body: 0.035, thumpHi: 160, thumpLo: 45, thump: 0.09, thumpAmt: 1.2, tail: 0.35, tailAmt: 0.7, drive: 3.2, verb: 0 });
    const echo = [0.18, 0.33, 0.52].map((d) => Math.round(d * sr));
    const src = Float32Array.from(b);
    echo.forEach((d, k) => { for (let i = d; i < b.length; i++) b[i] += src[i - d] * 0.35 / (k + 1); });
    addTail(b, sr, 0.4, 1.4);
    return finish(b, sr);
  },
  rocket: (sr) => {
    // Launch: pop + rising hiss + low rumble.
    const r = rng(16), f = svf(), g = svf();
    let ph = 0;
    return finish(render(sr, 1.0, (t) => {
      const n = r();
      const pop = g(n, 900, 0.9, sr).bp * expEnv(t, 0.02) * 2.5;
      const hiss = f(n, lerpExp(500, 3500, t / 0.6), 2, sr).bp * atk(t, 0.05) * expEnv(t, 0.35) * 1.6;
      ph += TAU * lerpExp(90, 40, t) / sr;
      const rumble = Math.sin(ph) * expEnv(t, 0.25) * 0.9;
      return sat(pop + hiss + rumble, 2.0);
    }), sr);
  },
  blade: (sr) => {
    // Swish: resonant band-pass sweep over noise with a bell envelope.
    const r = rng(17), f = svf();
    const dur = 0.3;
    return finish(render(sr, dur, (t) => {
      const p = t / dur;
      const fc = p < 0.4 ? lerpExp(500, 4200, p / 0.4) : lerpExp(4200, 1200, (p - 0.4) / 0.6);
      const env = Math.sin(Math.PI * Math.min(1, p * 1.15)) ** 2;
      return f(r(), fc, 4, sr).bp * env;
    }), sr, 0.75);
  },
};

// --- Mechanical / body sounds ------------------------------------------
function click(sr, seed, freq, dur = 0.05, q = 8) {
  const r = rng(seed), f = svf();
  return render(sr, dur, (t) => f(r(), freq, q, sr).bp * expEnv(t, dur / 6) * 3);
}
function mixAt(dst, src, sr, at, gain = 1) {
  const o = Math.round(at * sr);
  for (let i = 0; i < src.length && o + i < dst.length; i++) dst[o + i] += src[i] * gain;
  return dst;
}
function tone(sr, dur, freq, opts = {}) {
  const { decay = dur / 3, attack = 0.004, harm = [1, 0.3, 0.1], slide = 1, type = 'sin' } = opts;
  let ph = 0;
  return render(sr, dur, (t) => {
    ph += TAU * freq * Math.pow(slide, t / dur) / sr;
    let v = 0;
    if (type === 'sq') v = Math.sign(Math.sin(ph)) * 0.5;
    else harm.forEach((a, k) => { v += a * Math.sin(ph * (k + 1)); });
    return v * atk(t, attack) * expEnv(t, decay);
  });
}
function seq(sr, dur, parts, peak = 0.8) {
  const out = new Float32Array(Math.ceil(sr * dur));
  parts.forEach(([at, buf, g]) => mixAt(out, buf, sr, at, g ?? 1));
  return finish(out, sr, peak);
}
function thud(sr, seed, f0, dur, grit) {
  const r = rng(seed), f = svf(), g = svf();
  let ph = 0;
  return render(sr, dur, (t) => {
    ph += TAU * lerpExp(f0, f0 * 0.5, t / dur) / sr;
    const n = r();
    return Math.sin(ph) * expEnv(t, dur / 4) + f(n, 2500, 0.7, sr).bp * expEnv(t, dur / 8) * grit + g(n, 400, 0.7, sr).lp * expEnv(t, dur / 5) * 0.8;
  });
}

const S = {
  ...W,
  reload: (sr) => seq(sr, 0.8, [[0, click(sr, 21, 1800)], [0.02, click(sr, 22, 700, 0.08, 4), 0.7], [0.38, click(sr, 23, 2600)], [0.62, click(sr, 24, 1400, 0.06, 6)], [0.64, click(sr, 25, 3200), 0.8]]),
  empty: (sr) => seq(sr, 0.1, [[0, click(sr, 26, 2200, 0.06, 10)]], 0.5),
  footstep: (sr) => finish(thud(sr, 31, 90, 0.14, 0.6), sr, 0.45),
  jump: (sr) => {
    const r = rng(32), f = svf();
    return finish(render(sr, 0.22, (t) => f(r(), lerpExp(500, 1600, t / 0.22), 1.5, sr).bp * Math.sin(Math.PI * t / 0.22)), sr, 0.4);
  },
  land: (sr) => finish(thud(sr, 33, 70, 0.22, 0.9), sr, 0.65),
  hit: (sr) => seq(sr, 0.09, [[0, tone(sr, 0.06, 1900, { decay: 0.015, harm: [1, 0.2] })], [0, click(sr, 41, 5000, 0.03, 3), 0.4]], 0.55),
  headshot: (sr) => seq(sr, 0.35, [[0, tone(sr, 0.3, 2600, { decay: 0.07, harm: [1, 0, 0.3, 0, 0.15] })], [0, tone(sr, 0.3, 3900, { decay: 0.05 }), 0.4], [0, click(sr, 42, 6000, 0.03, 3), 0.5]], 0.65),
  kill: (sr) => seq(sr, 0.55, [[0, tone(sr, 0.25, 880, { decay: 0.08 })], [0.09, tone(sr, 0.4, 1318.5, { decay: 0.12 })], [0.09, tone(sr, 0.4, 1760, { decay: 0.1 }), 0.4]], 0.7),
  hurt: (sr) => {
    const r = rng(43), f = svf();
    let ph = 0;
    return finish(render(sr, 0.3, (t) => {
      ph += TAU * lerpExp(160, 60, t / 0.3) / sr;
      return Math.sin(ph) * expEnv(t, 0.06) + f(r(), 700, 1, sr).bp * expEnv(t, 0.05) * 1.5;
    }), sr, 0.7);
  },
  death: (sr) => seq(sr, 0.9, [[0, tone(sr, 0.8, 330, { decay: 0.3, slide: 0.4, harm: [1, 0.5, 0.25] })], [0, thud(sr, 44, 60, 0.4, 0.5), 0.8]], 0.7),
  explosion: (sr) => {
    const r = rng(51), f = svf(), g = svf();
    let ph = 0, crackle = 0;
    const out = render(sr, 2.0, (t) => {
      const n = r();
      const blast = f(n, lerpExp(5000, 150, t / 0.9), 0.8, sr).lp * expEnv(t, 0.35) * 2.5;
      ph += TAU * lerpExp(70, 25, t / 1.0) / sr;
      const sub = Math.sin(ph) * expEnv(t, 0.4) * 1.4 * atk(t, 0.003);
      if (r() > 0.9985) crackle = 1;
      crackle *= 0.995;
      const deb = g(n, 3000, 2, sr).bp * crackle * expEnv(t, 0.7) * (t > 0.08 ? 1 : 0);
      return sat(blast + sub + deb, 2.5);
    });
    addTail(out, sr, 0.3, 1.2);
    return finish(out, sr, 0.95);
  },
  pickup: (sr) => seq(sr, 0.4, [[0, tone(sr, 0.15, 784, { decay: 0.05 })], [0.06, tone(sr, 0.15, 988, { decay: 0.05 })], [0.12, tone(sr, 0.25, 1319, { decay: 0.08 })]], 0.5),
  ui_click: (sr) => seq(sr, 0.05, [[0, tone(sr, 0.04, 1200, { decay: 0.008, harm: [1] })], [0, click(sr, 61, 4000, 0.02, 3), 0.3]], 0.4),
  ui_hover: (sr) => seq(sr, 0.04, [[0, tone(sr, 0.03, 2000, { decay: 0.006, harm: [1] })]], 0.2),
  round_start: (sr) => seq(sr, 1.3, [[0, tone(sr, 0.2, 660, { decay: 0.08, type: 'sq' })], [0.33, tone(sr, 0.2, 660, { decay: 0.08, type: 'sq' })], [0.66, tone(sr, 0.2, 660, { decay: 0.08, type: 'sq' })], [1.0, tone(sr, 0.3, 1320, { decay: 0.12, type: 'sq' })]], 0.45),
  round_end: (sr) => seq(sr, 1.2, [[0, tone(sr, 1.1, 392, { decay: 0.45, harm: [1, 0.6, 0.4, 0.2], attack: 0.02 })], [0, tone(sr, 1.1, 493.9, { decay: 0.45, harm: [1, 0.6, 0.4, 0.2], attack: 0.02 })], [0, tone(sr, 1.1, 587.3, { decay: 0.45, harm: [1, 0.6, 0.4, 0.2], attack: 0.02 })]], 0.6),
  victory: (sr) => seq(sr, 1.4, [523.3, 659.3, 784, 1046.5].map((f, k) => [k * 0.13, tone(sr, k === 3 ? 1.0 : 0.3, f, { decay: k === 3 ? 0.35 : 0.1, harm: [1, 0.4, 0.2] })]), 0.6),
  defeat: (sr) => seq(sr, 1.5, [523.3, 466.2, 392, 311.1].map((f, k) => [k * 0.22, tone(sr, k === 3 ? 1.0 : 0.35, f, { decay: k === 3 ? 0.4 : 0.12, harm: [1, 0.5, 0.3] })]), 0.6),
};

const SOUND_NAMES = Object.keys(S);
const WEAPON_SOUNDS = Object.keys(W);

// Render sound `name` at sample rate `sr`. Returns a mono Float32Array.
function synth(name, sr = 44100) {
  const f = S[name];
  if (!f) throw new Error('Unknown sound: ' + name);
  return f(sr);
}


// Per-sound defaults: volume, random pitch spread, max distance (m).
const DEF = {
  rifle: [0.8, 0.04, 120], smg: [0.65, 0.05, 90], pistol: [0.7, 0.04, 90], revolver: [0.85, 0.03, 110],
  shotgun: [0.95, 0.03, 120], sniper: [1, 0.02, 200], rocket: [0.85, 0.03, 140],
  blade: [0.6, 0.08, 25], explosion: [1, 0.06, 200], footstep: [0.35, 0.12, 30],
  jump: [0.4, 0.08, 25], land: [0.5, 0.08, 30], reload: [0.55, 0.02, 25],
  empty: [0.5, 0.03, 15], hurt: [0.6, 0.06, 30], death: [0.7, 0.04, 50],
};
const MAX_VOICES = 48;

function createAudio() {
  let ctx = null, master = null, sfx = null, verb = null, volume = 0.8, muted = false;
  const buffers = new Map();
  const voices = [];
  const listener = { pos: { x: 0, y: 0, z: 0 }, fwd: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } };

  function init() {
    if (ctx) return ctx;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp).connect(ctx.destination);
    sfx = ctx.createGain();
    sfx.connect(master);
    // Procedural room impulse for the reverb bus.
    const sr = ctx.sampleRate, len = Math.round(sr * 1.6);
    const ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let s = 1234 + c * 999;
      for (let i = 0; i < len; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        d[i] = ((s / 0x7fffffff) * 2 - 1) * Math.pow(1 - i / len, 3) * 0.5;
      }
    }
    verb = ctx.createConvolver();
    verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.35;
    verb.connect(vg).connect(master);
    applyListener();
    return ctx;
  }

  function buffer(name) {
    let b = buffers.get(name);
    if (!b) {
      const data = synth(name, ctx.sampleRate);
      b = ctx.createBuffer(1, data.length, ctx.sampleRate);
      b.copyToChannel ? b.copyToChannel(data, 0) : b.getChannelData(0).set(data);
      buffers.set(name, b);
    }
    return b;
  }

  function applyListener() {
    if (!ctx) return;
    const L = ctx.listener, { pos: p, fwd: f, up: u } = listener, t = ctx.currentTime;
    if (L.positionX) {
      L.positionX.setValueAtTime(p.x, t); L.positionY.setValueAtTime(p.y, t); L.positionZ.setValueAtTime(p.z, t);
      L.forwardX.setValueAtTime(f.x, t); L.forwardY.setValueAtTime(f.y, t); L.forwardZ.setValueAtTime(f.z, t);
      L.upX.setValueAtTime(u.x, t); L.upY.setValueAtTime(u.y, t); L.upZ.setValueAtTime(u.z, t);
    } else {
      L.setPosition(p.x, p.y, p.z);
      L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
    }
  }

  function stealVoice() {
    while (voices.length >= MAX_VOICES) {
      const v = voices.shift();
      try { v.stop(); } catch (e) { /* already stopped */ }
    }
  }

  const api = {
    // Call from a user gesture (click / pointer lock / key) to allow audio.
    unlock() {
      if (!init()) return;
      if (ctx.state === 'suspended') ctx.resume();
      // Pre-render the common sounds so the first shot has no hitch.
      WEAPON_SOUNDS.concat(['footstep', 'hit', 'kill']).forEach(buffer);
    },
    // Pre-render every sound (e.g. behind a loading screen).
    preload() { if (init()) SOUND_NAMES.forEach(buffer); },
    get context() { return ctx; },
    get ready() { return !!ctx && ctx.state === 'running'; },

    setListener(pos, forward, up) {
      listener.pos = pos;
      if (forward) listener.fwd = forward;
      if (up) listener.up = up;
      applyListener();
    },
    setMasterVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master && !muted) master.gain.value = volume; },
    mute(m = true) { muted = !!m; if (master) master.gain.value = muted ? 0 : volume; },

    // play(name, {pos, volume, pitch, maxDistance}) -> handle with stop().
    // Without pos the sound is 2D (the local player's own sounds and UI).
    play(name, opts = {}) {
      if (!ctx || ctx.state === 'closed') return null;
      const [dv, spread, dmax] = DEF[name] || [0.7, 0, 60];
      const src = ctx.createBufferSource();
      src.buffer = buffer(name);
      src.playbackRate.value = (opts.pitch || 1) * (1 + (Math.random() * 2 - 1) * spread);
      const g = ctx.createGain();
      g.gain.value = (opts.volume ?? 1) * dv;
      src.connect(g);
      if (opts.pos) {
        const p = opts.pos, l = listener.pos;
        const dist = Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z);
        const maxD = opts.maxDistance || dmax;
        if (dist > maxD * 1.5) return null; // inaudible, skip
        // Air absorption: far sounds lose their highs.
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 20000 * Math.pow(0.08, Math.min(1, dist / maxD));
        const pan = ctx.createPanner();
        pan.panningModel = 'HRTF';
        pan.distanceModel = 'inverse';
        pan.refDistance = 3; pan.maxDistance = maxD; pan.rolloffFactor = 1.2;
        if (pan.positionX) { pan.positionX.value = p.x; pan.positionY.value = p.y; pan.positionZ.value = p.z; }
        else pan.setPosition(p.x, p.y, p.z);
        g.connect(lp).connect(pan).connect(sfx);
        // Farther sounds are more reverberant.
        const send = ctx.createGain();
        send.gain.value = 0.15 + 0.6 * Math.min(1, dist / maxD);
        pan.connect(send).connect(verb);
      } else {
        g.connect(sfx);
        const send = ctx.createGain(); send.gain.value = 0.12;
        g.connect(send).connect(verb);
      }
      stealVoice();
      voices.push(src);
      src.onended = () => { const i = voices.indexOf(src); if (i >= 0) voices.splice(i, 1); g.disconnect(); };
      src.start();
      return { stop: () => { try { src.stop(); } catch (e) { /* noop */ } } };
    },

    // Fire sound for a weapon id; unknown ids fall back to the rifle.
    weapon(id, pos) { return api.play(WEAPON_SOUNDS.includes(id) ? id : 'rifle', { pos }); },
  };
  return api;
}

globalThis.GameAudio={create:createAudio,synth,SOUNDS:SOUND_NAMES,WEAPONS:WEAPON_SOUNDS};
})();
