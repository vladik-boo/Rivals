/* Procedural character animation. Plain script, zero deps, renderer-agnostic.
 * Browser: global ANIM. Node: module.exports = ANIM.
 *
 * Body space: x right, y up, forward = -Z, feet at y=0 (the caller multiplies by
 * T(pos)*RY(yaw)). Matrices are column-major 4x4 arrays (WebGL order).
 *
 *   ANIM.tick(e, w, dt)  advance gait state stored in e.an (call once per sim step)
 *   ANIM.pose(e, w)      -> { parts:[[matrix, colorKey]], gun, head }
 *       colorKey: 'col' shirt/sleeves, 'skin', 'hair', 'pants', 'dark' (belt, shoes, eyes)
 *
 * Entity fields read: vel[3], yaw, pitch, h (1.8 standing, 1.25 crouched), ground, alive,
 * slide (>0 sliding), cd (fire cooldown), rl (reloading), swing (melee), swap, kick.
 * Weapon fields read: melee, lh (fore-grip z, 0 = one hand), k ('rl' rides the shoulder).
 * Everything is driven by velocity relative to facing: walk / run / sprint / strafe /
 * backpedal blend continuously; crouch, crouch-walk, jump, fall, land and slide layer on top.
 */
(function (root) {
  'use strict';
  const { sin, cos, abs, min, max, sqrt, acos, PI } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const M = (...m) => m.reduce(mul);
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const T = (x, y, z) => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
  const S = (x, y, z) => { const m = I(); m[0] = x; m[5] = y === undefined ? x : y; m[10] = z === undefined ? x : z; return m; };
  const RX = (a) => { const c = cos(a), s = sin(a), m = I(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
  const RY = (a) => { const c = cos(a), s = sin(a), m = I(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
  const RZ = (a) => { const c = cos(a), s = sin(a), m = I(); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
  const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const len = (a) => sqrt(dot(a, a));
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => scl(a, 1 / (len(a) || 1));
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // Skeleton (meters). Hip line sits at hh = 0.8 - crouch, matching the hitboxes.
  const THIGH = 0.4, SHIN = 0.38, ANKLE = 0.07, UARM = 0.31, FARM = 0.29, HIPX = 0.13, SHX = 0.3, SHY = 0.56;

  /** Two-bone IK. Returns [upper, lower] frames; each bone runs along its local -Y. */
  function ik(r, t, pole, a, b) {
    let d = sub(t, r), L = len(d); const mx = (a + b) * 0.999;
    if (L < 1e-4) { d = [0, -1e-4, 0]; L = 1e-4; }
    if (L > mx) { d = scl(d, mx / L); L = mx; }
    const y = scl(d, -1 / L);
    let z = sub(pole, scl(y, dot(pole, y)));
    if (len(z) < 1e-4) z = [0, 0, -1];
    z = nrm(scl(z, -1)); const x = crs(y, z);
    const B = [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, r[0], r[1], r[2], 1];
    const al = acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1));
    const ga = acos(clamp((b * b + L * L - a * a) / (2 * b * L), -1, 1));
    const m1 = mul(B, RX(al));
    return [m1, M(m1, T(0, -a, 0), RX(-(al + ga)))];
  }

  const ease = (cur, tgt, k) => cur + (tgt - cur) * k;

  function state(e) {
    return e.an || (e.an = { ph: 0, mv: 0, vf: 0, vr: 0, air: 0, land: 0, vy: 0, sl: 0, spr: 0, rl: 0, t: 0, gr: true, lean: 0, roll: 0 });
  }

  function tick(e, w, dt) {
    const s = state(e); if (!e.alive || dt <= 0) return s;
    const v = e.vel, sy = sin(e.yaw), cy = cos(e.yaw);
    const vf = -v[0] * sy - v[2] * cy, vr = v[0] * cy - v[2] * sy, hs = Math.hypot(vf, vr);
    const k = 1 - Math.exp(-dt * 10), kf = 1 - Math.exp(-dt * 18);
    s.t += dt;
    s.vf = ease(s.vf, vf, kf); s.vr = ease(s.vr, vr, kf);
    const sliding = (e.slide > 0) || (e.h < 1.5 && hs > 7.8 && e.ground);
    s.sl = ease(s.sl, sliding ? 1 : 0, 1 - Math.exp(-dt * 14));
    s.mv = ease(s.mv, e.ground && !sliding ? clamp(hs / 2.2, 0, 1) : 0, k);
    s.air = ease(s.air, e.ground ? 0 : 1, 1 - Math.exp(-dt * (e.ground ? 25 : 8)));
    if (e.ground && !s.gr && s.vy < -3) s.land = clamp(-s.vy / 13, 0.25, 1);
    s.land = max(0, s.land - dt * 3.2);
    s.gr = e.ground; s.vy = v[1];
    s.spr = ease(s.spr, hs > 8.2 && e.ground && e.cd <= 0 && !(e.rl > 0) && !w.melee && vf > 6 ? 1 : 0, 1 - Math.exp(-dt * 8));
    s.rl = ease(s.rl, e.rl > 0 ? 1 : 0, 1 - Math.exp(-dt * 12));
    // lean into motion: forward with speed (more when sprinting), back when backpedalling, roll into strafes
    s.lean = ease(s.lean, clamp(s.vf / 9.6, -1, 1) * 0.16 + s.spr * 0.1, k);
    s.roll = ease(s.roll, -clamp(s.vr / 9.6, -1, 1) * 0.11, k);
    // gait: cycle distance grows with speed so cadence rises slower than speed
    const cyc = 1.2 + hs * 0.22;
    s.ph = (s.ph + (2 * PI * hs / cyc) * dt * (e.ground ? 1 : 0.3)) % (2 * PI * 64);
    return s;
  }

  function pose(e, w) {
    const s = state(e), co = clamp(1.8 - e.h, 0, 0.55), cw = co / 0.55, hh = 0.8 - co;
    const hs = Math.hypot(s.vf, s.vr), mv = s.mv, air = s.air, sl = s.sl;
    const dir = hs > 0.05 ? [s.vr / hs, 0, -s.vf / hs] : [0, 0, -1];
    const side = abs(dir[0]), back = s.vf < 0 ? clamp(-s.vf / max(hs, 1e-3), 0, 1) : 0;
    const A = min(0.5, 0.12 + hs * 0.05) * (1 - side * 0.35) * (1 - back * 0.2) * (1 - cw * 0.35);
    const lift = (0.1 + clamp((hs - 4) / 5, 0, 1) * 0.2) * (1 - cw * 0.4);
    const ph = s.ph, breathe = sin(s.t * 2.1) * 0.006 * (1 - mv);
    // pelvis: lower while moving / landing / sliding, bounce twice per cycle
    const run = clamp((hs - 4) / 4, 0, 1);
    const bob = mv * (0.018 + run * 0.025) * abs(sin(ph * 2 + (run > 0.5 ? 0 : PI / 2)));
    const hipY = hh + 0.02 - mv * (0.012 + run * 0.02) - bob - s.land * 0.2 * (1 - cw) - sl * 0.04 + breathe;
    const lean = s.lean * (1 - sl) + cw * 0.18 * (1 - sl) - sl * 0.45 + s.land * 0.25 - air * 0.05;
    const roll = s.roll * (1 - sl);
    const twist = mv * sin(ph) * 0.12 * (1 - cw * 0.5);
    const C = M(T(0, hipY, 0), RY(twist * 0.4), RZ(roll), RX(-lean));
    const parts = [];
    parts.push([M(C, T(0, 0.04, 0), S(0.64, 0.12, 0.36)), 'dark']);
    parts.push([M(C, T(0, 0.33, 0), S(0.62, 0.58, 0.34)), 'col']);
    const head = M(C, T(0, 0.88, 0), RX(lean + (e.alive ? e.pitch : 0) * 0.4 - twist * 0));
    parts.push([M(head, S(0.42)), 'skin'], [M(head, T(0, 0.2, 0.02), S(0.45, 0.1, 0.45)), 'hair']);
    for (const sx of [-1, 1]) parts.push([M(head, T(sx * 0.09, 0.03, -0.212), S(0.07, 0.1, 0.02)), 'dark']);

    // ---- legs
    const crouchStance = [[-0.17, -0.2], [0.17, 0.24]]; // kneel: left foot ahead, right tucked back
    const idleStance = [[-0.15, -0.07], [0.15, 0.08]];
    for (let i = 0; i < 2; i++) {
      const sx = i ? 1 : -1, p = ph + (i ? PI : 0);
      const hip = [sx * HIPX, hipY, 0];
      // ground gait: foot sweeps along the travel direction, lifts on the forward swing
      const c = cos(p), sw = max(0, -sin(p));
      const st = lerp3([idleStance[i][0], 0, idleStance[i][1]], [crouchStance[i][0], 0, crouchStance[i][1]], cw);
      const keep = [sx * (0.15 + side * 0.05), 0, 0];
      const base = lerp3(st, keep, mv);
      let f = [base[0] + dir[0] * A * c * mv, ANKLE + sw * lift * mv, base[2] + dir[2] * A * c * mv];
      // air: tuck on the way up, reach for the ground on the way down
      const up = clamp(s.vy / 6, -1, 1);
      const fa = up > 0
        ? [sx * 0.16, hipY - (i ? 0.42 : 0.55), i ? 0.12 : -0.18]
        : [sx * 0.16, hipY - (i ? 0.7 : 0.62), i ? 0.06 : -0.14];
      f = lerp3(f, fa, air);
      // slide: lead leg straight out front, back leg folded under
      const fs = i ? [0.2, ANKLE, 0.12] : [-0.1, 0.1, -0.78];
      f = lerp3(f, fs, sl);
      const pole = [sx * 0.15, 0, -1];
      const [th, sh] = ik(hip, f, pole, THIGH, SHIN);
      parts.push([M(th, T(0, -THIGH / 2, 0), S(0.21, THIGH + 0.04, 0.23)), 'pants']);
      parts.push([M(sh, T(0, -SHIN / 2, 0), S(0.18, SHIN, 0.2)), 'pants']);
      const ank = xf(sh, [0, -SHIN, 0]);
      const toe = sw * mv * (s.vf >= 0 ? -0.5 : 0.35) * (1 - air) + air * 0.35 * (up > 0 ? 1 : -0.4) - sl * (i ? 0 : 0.6) + (i ? cw * 0.7 * (1 - mv) : 0);
      parts.push([M(T(ank[0], ank[1], ank[2]), RY(-sx * 0.08), RX(toe), T(0, -0.035, -0.06), S(0.2, 0.1, 0.3)), 'shoe']);
    }

    // ---- arms + weapon. The gun hangs off the right shoulder in body space so aim stays true while the torso leans.
    const melee = !!w.melee, rk = w.k === 'rl', ap = e.alive ? e.pitch : 0;
    const shR = xf(C, [SHX, SHY, 0]), shL = xf(C, [-SHX, SHY, 0]);
    const sv = e.swing > 0 ? sin(e.swing / 0.3 * PI) * 1.2 : 0, sp = s.spr, rl = s.rl, swp = e.swap > 0 ? e.swap / 0.28 : 0;
    const gx = rk ? 0.2 : melee ? 0.24 : 0.13, gy = rk ? 0.12 : -0.06;
    const piv = xf(C, [gx, SHY + gy, 0]);
    const gun = M(T(piv[0], piv[1], piv[2]),
      RY(sp * 0.85 + (melee ? 0 : -0.04)), RX(ap * (1 - sp) - sv + sp * 0.3 - swp * 1.1 + rl * 0.25 - sl * 0.1), RZ(rl * 0.5 - sp * 0.5),
      T(sp * 0.04, sp * -0.1, (rk ? 0.06 : melee ? -0.3 : -0.24) + sp * 0.1 + (e.kick || 0) * 1.5));
    const grip = xf(gun, melee ? [0, -0.02, 0.05] : rk ? [0, -0.1, -0.05] : [0, -0.11, -0.01]);
    const [ru, rf] = ik(shR, grip, [0.6, -0.8, 0.35], UARM, FARM);
    let lt;
    if (melee) {
      // free arm swings against the legs (counter to the left leg), raised a bit in the air / slide for balance
      const a = -sin(ph) * 0.55 * mv * (0.6 + run * 0.6) + air * 0.6 + sl * 0.9;
      lt = [shL[0] - 0.08 - air * 0.15 - sl * 0.25, shL[1] - 0.55 + air * 0.2 + sl * 0.25 + (1 - cos(a)) * 0.2, shL[2] - sin(a) * 0.5];
    } else if (w.lh) {
      lt = xf(gun, rl > 0.05 ? [0, -0.17 - sin(s.t * 9) * 0.03 * rl, -0.08] : [0, -0.05, w.lh + 0.04]);
      lt = lerp3(lt, xf(gun, [0, -0.17 - sin(s.t * 9) * 0.03, -0.08]), rl);
    } else {
      lt = xf(gun, [-0.05, -0.12, 0.02]); // pistol: support hand under the grip
    }
    const [lu, lf] = ik(shL, lt, [-0.6, -0.8, melee ? 0.4 : 0.15], UARM, FARM);
    for (const [u, f] of [[ru, rf], [lu, lf]]) {
      parts.push([M(u, T(0, -UARM / 2, 0), S(0.15, UARM + 0.04, 0.15)), 'arm']);
      parts.push([M(f, T(0, -FARM / 2, 0), S(0.13, FARM, 0.13)), 'arm']);
      parts.push([M(f, T(0, -FARM - 0.03, 0), S(0.1, 0.1, 0.1)), 'skin']);
    }
    return { parts, gun, head, body: C, hip: hipY };
  }

  const ANIM = { tick, pose, ik, state, _m: { M, T, S, RX, RY, RZ, xf } };
  root.ANIM = ANIM;
  if (typeof module === 'object') module.exports = ANIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
