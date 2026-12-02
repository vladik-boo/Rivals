// Tiny headless arena used by bot tests: grid collision, hitscan weapons, damage.
'use strict';
const BOTS = require('./bots.js');

// Stub map: 40x40 arena with outer walls, a long wall with a gap, and some crates.
function stubMap() {
  const w = 40, h = 40, walk = new Uint8Array(w * h).fill(1);
  const block = (x0, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) walk[z * w + x] = 0; };
  block(0, 0, 39, 0); block(0, 39, 39, 39); block(0, 0, 0, 39); block(39, 0, 39, 39);
  block(19, 1, 20, 30);          // central wall, gap at z 31..38
  block(8, 8, 10, 10); block(28, 26, 30, 28); block(6, 26, 8, 27); block(30, 8, 31, 12);
  const nav = { cell: 1, w, h, ox: -20, oz: -20, walk };
  const cover = [{ x: -10.5, z: -8.5 }, { x: 11.5, z: 6.5 }, { x: -12.5, z: 8.5 }, { x: 10.5, z: -9.5 }, { x: -1.5, z: -5 }, { x: 1.5, z: 5 }];
  return { nav, cover, patrol: [{ x: -15, z: -15 }, { x: 15, z: 15 }, { x: -15, z: 15 }, { x: 15, z: -15 }] };
}

const WEAPONS = {
  rifle: { range: 60, damage: 16, fireRate: 8, auto: true, mag: 30 },
  shotgun: { range: 14, damage: 11, pellets: 8, fireRate: 1.2, auto: false, mag: 6, ideal: 5 },
  sniper: { range: 150, damage: 95, fireRate: 0.8, auto: false, mag: 5, ideal: 40 },
};

function makeSim(map, seed) {
  const grid = new BOTS.Grid(map.nav);
  const rng = BOTS.rng(seed || 7);
  const ents = [];
  let time = 0;
  const shots = [];
  function spawn(id, team, x, z, o) {
    const e = Object.assign({ id, team, alive: true, hp: 100, maxHp: 100, pos: { x, y: 0, z }, vel: { x: 0, y: 0, z: 0 },
      yaw: 0, pitch: 0, eye: 1.6, weapon: 'rifle', weapons: ['rifle', 'shotgun', 'sniper'], mag: 30, ammo: 999,
      reloading: false, reloadT: 0, cd: 0, kills: 0 }, o || {});
    e.mag = WEAPONS[e.weapon].mag;
    ents.push(e); return e;
  }
  const P = (v) => (Array.isArray(v) ? { x: v[0], y: v[1], z: v[2] } : v);
  const los = (a, b) => { a = P(a); b = P(b); return grid.clear(a.x, a.z, b.x, b.z, 0); };
  function snapshot() { return { time, entities: ents.map((e) => Object.assign({}, e, { pos: Object.assign({}, e.pos), magSize: WEAPONS[e.weapon].mag })) }; }
  function move(e, dx, dz) {
    const nx = e.pos.x + dx, nz = e.pos.z + dz, r = 0.3;
    const free = (x, z) => grid.okWorld(x, z) && grid.okWorld(x - r, z - r) && grid.okWorld(x + r, z - r) && grid.okWorld(x - r, z + r) && grid.okWorld(x + r, z + r);
    if (free(nx, e.pos.z)) e.pos.x = nx;
    if (free(e.pos.x, nz)) e.pos.z = nz;
  }
  function hitscan(e, onHit) {
    const w = WEAPONS[e.weapon];
    const n = w.pellets || 1;
    for (let p = 0; p < n; p++) {
      const sp = w.pellets ? 0.06 : 0.004;
      const yaw = e.yaw + (rng() - 0.5) * sp * 2, pitch = e.pitch + (rng() - 0.5) * sp * 2;
      const dx = -Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
      const o = { x: e.pos.x, y: e.pos.y + e.eye, z: e.pos.z };
      let best = null, bt = Infinity;
      for (const t of ents) {
        if (t === e || !t.alive) continue;
        if (t.team != null && t.team === e.team) continue;
        const cx = t.pos.x - o.x, cz = t.pos.z - o.z;
        const tt = cx * dx + cz * dz; if (tt <= 0 || tt > w.range) continue;
        const px = o.x + dx * tt - t.pos.x, pz = o.z + dz * tt - t.pos.z;
        const y = o.y + dy * tt - t.pos.y;
        if (px * px + pz * pz < 0.4 * 0.4 && y > 0 && y < 1.85 && tt < bt) {
          if (los(o, t.pos)) { bt = tt; best = { t, head: y > 1.45 }; }
        }
      }
      if (best) onHit(best.t, w.damage * (best.head ? 2 : 1));
    }
  }
  function apply(e, c, dt, sys) {
    if (!e.alive || !c) return;
    const sp = c.sprint ? 6.5 : 5;
    e.vel = { x: c.moveX * sp, y: 0, z: c.moveZ * sp };
    move(e, e.vel.x * dt, e.vel.z * dt);
    e.yaw = c.yaw; e.pitch = c.pitch;
    if (c.weapon && WEAPONS[c.weapon] && c.weapon !== e.weapon) { e.weapon = c.weapon; e.mag = WEAPONS[e.weapon].mag; e.cd = 0.4; e.reloading = false; }
    if (c.reload && !e.reloading && e.mag < WEAPONS[e.weapon].mag) { e.reloading = true; e.reloadT = 1.5; }
    if (e.reloading) { e.reloadT -= dt; if (e.reloadT <= 0) { e.reloading = false; e.mag = WEAPONS[e.weapon].mag; } }
    e.cd -= dt;
    if (c.fire && e.cd <= 0 && e.mag > 0 && !e.reloading) {
      e.mag--; e.cd = 1 / WEAPONS[e.weapon].fireRate; shots.push({ id: e.id, t: time });
      for (const s of sys) s.onNoise(e.pos, 30);
      hitscan(e, (t, dmg) => {
        t.hp -= dmg; for (const s of sys) s.onDamage(t.id, e.id);
        if (t.hp <= 0) { t.alive = false; e.kills++; }
      });
    }
  }
  // systems: array of {sys, ids}
  function step(systems, dt) {
    time += dt;
    const snap = snapshot();
    const all = systems.map((s) => s.sys);
    const cmds = new Map();
    for (const s of systems) for (const [id, c] of s.sys.update(dt, snap)) cmds.set(id, c);
    for (const e of ents) apply(e, cmds.get(e.id), dt, all);
    return cmds;
  }
  return { grid, ents, spawn, step, los, shots, get time() { return time; }, snapshot };
}

module.exports = { stubMap, makeSim, WEAPONS, BOTS };
