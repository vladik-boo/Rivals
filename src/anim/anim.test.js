'use strict';
const test = require('node:test');
const assert = require('node:assert');
const ANIM = require('./anim.js');
const { xf } = ANIM._m;

const W = { ar: { k: 'ar', lh: -0.36 }, kn: { k: 'kn', melee: 1, lh: 0 }, pi: { k: 'pi', lh: 0 } };
const ent = (o = {}) => Object.assign({ vel: [0, 0, 0], yaw: 0, pitch: 0, h: 1.8, ground: true, alive: true, slide: 0, cd: 0, rl: 0, swing: 0, swap: 0, kick: 0 }, o);
// local velocity -> world for yaw 0 (forward = -Z, right = +X)
const vel = (fwd, right, up = 0) => [right, up, -fwd];
const run = (e, w, sec, dt = 1 / 60) => { for (let t = 0; t < sec; t += dt) ANIM.tick(e, w, dt); return ANIM.pose(e, w); };
const center = (m) => xf(m, [0, 0, 0]);
// feet are the 'dark' parts after the head (belt + 2 eyes precede them); find shoes = dark parts below hip
const feet = (P) => P.parts.filter(([m, c]) => (c === 'dark' || c === 'shoe') && center(m)[1] < P.hip - 0.1).map(([m]) => center(m));
const headY = (P) => center(P.head)[1];
const finite = (P) => P.parts.every(([m]) => m.every(Number.isFinite)) && P.gun.every(Number.isFinite);

test('two-bone IK lands on reachable targets and bends toward the pole', () => {
  const [u, l] = ANIM.ik([0, 1, 0], [0.1, 0.4, -0.2], [0, 0, -1], 0.4, 0.38);
  const end = xf(l, [0, -0.38, 0]);
  assert.ok(Math.hypot(end[0] - 0.1, end[1] - 0.4, end[2] + 0.2) < 1e-6, `end ${end}`);
  const knee = xf(u, [0, -0.4, 0]);
  assert.ok(knee[2] < -0.2, 'knee bends forward toward the pole');
});

test('idle: feet planted, stays finite, gun aims where the character looks', () => {
  for (const pitch of [-0.6, 0, 0.5]) {
    const P = run(ent({ pitch }), W.ar, 0.5);
    assert.ok(finite(P));
    const f = feet(P); assert.strictEqual(f.length, 2);
    for (const p of f) assert.ok(p[1] < 0.12, `foot on ground ${p}`);
    const a = xf(P.gun, [0, 0, 0]), b = xf(P.gun, [0, 0, -1]);
    const gp = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
    assert.ok(Math.abs(gp - pitch) < 0.05, `gun pitch ${gp} vs ${pitch}`);
  }
});

test('walking forward swings feet along Z, strafing along X', () => {
  const span = (fwd, right) => {
    const e = ent({ vel: vel(fwd, right) }); run(e, W.ar, 0.5);
    let x = [1e9, -1e9], z = [1e9, -1e9];
    for (let i = 0; i < 60; i++) { const f = feet(run(e, W.ar, 1 / 60))[0]; x = [Math.min(x[0], f[0]), Math.max(x[1], f[0])]; z = [Math.min(z[0], f[2]), Math.max(z[1], f[2])]; }
    return { x: x[1] - x[0], z: z[1] - z[0] };
  };
  const fw = span(7.2, 0), st = span(0, 7.2), sl = span(3.6, 0), bk = span(-7.2, 0);
  assert.ok(fw.z > 0.5 && fw.z > fw.x * 3, `forward ${JSON.stringify(fw)}`);
  assert.ok(st.x > 0.4 && st.x > st.z * 3, `strafe ${JSON.stringify(st)}`);
  assert.ok(sl.z < fw.z, 'slow walk takes shorter strides than running');
  assert.ok(bk.z > 0.3, 'backpedal steps too');
});

test('cadence rises with speed; sprint lowers the gun from the aim line', () => {
  const rate = (v) => { const e = ent({ vel: vel(v, 0) }); run(e, W.ar, 0.3); const a = e.an.ph; run(e, W.ar, 1); return e.an.ph - a; };
  assert.ok(rate(3.6) < rate(7.2) && rate(7.2) < rate(9.6));
  const P = run(ent({ vel: vel(9.6, 0) }), W.ar, 1);
  const a = xf(P.gun, [0, 0, 0]), b = xf(P.gun, [0, 0, -1]);
  assert.ok(Math.abs(b[0] - a[0]) > 0.4, 'sprint carries the rifle across the body');
});

test('crouch, crouch-walk, slide and landing lower the body', () => {
  const stand = headY(run(ent(), W.ar, 0.5));
  const cr = run(ent({ h: 1.25 }), W.ar, 0.5), cw = run(ent({ h: 1.25, vel: vel(3.6, 0) }), W.ar, 0.5);
  assert.ok(headY(cr) < stand - 0.4 && headY(cw) < stand - 0.4, 'crouched head is lower');
  for (const p of feet(cr)) assert.ok(p[1] < 0.15, 'crouched feet stay on the ground');
  const sl = run(ent({ h: 1.0, slide: 0.5, vel: vel(12, 0) }), W.ar, 0.4);
  assert.ok(headY(sl) < headY(cr), 'slide is lower than a crouch');
  assert.ok(Math.min(...feet(sl).map((p) => p[2])) < -0.6, 'slide: lead foot out in front');
  // land after a fall: pelvis dips then recovers
  const e = ent({ ground: false, vel: [0, -12, 0] }); run(e, W.ar, 0.3);
  e.ground = true; e.vel = [0, 0, 0];
  const dip = run(e, W.ar, 0.05).hip, after = run(e, W.ar, 0.6).hip;
  assert.ok(dip < after - 0.08, `land dip ${dip} vs ${after}`);
});

test('jumping tucks the feet off the ground; falling reaches down', () => {
  const up = run(ent({ ground: false, vel: [0, 6, 0] }), W.ar, 0.3);
  assert.ok(Math.min(...feet(up).map((p) => p[1])) > 0.15, 'tucked');
  const dn = run(ent({ ground: false, vel: [0, -8, 0] }), W.ar, 0.3);
  assert.ok(Math.min(...feet(dn).map((p) => p[1])) < Math.min(...feet(up).map((p) => p[1])), 'legs extend when falling');
});

test('every weapon and state combination stays finite', () => {
  for (const w of Object.values(W)) for (const h of [1.8, 1.25, 1.0]) for (const v of [[0, 0, 0], [9, 0, -3], [-4, 5, 2]])
    for (const g of [true, false]) {
      const e = ent({ h, vel: v, ground: g, rl: 0.5, swing: 0.1, swap: 0.1, slide: h < 1.1 ? 0.4 : 0 });
      assert.ok(finite(run(e, w, 0.2)));
    }
});
