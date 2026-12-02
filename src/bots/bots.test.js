'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { stubMap, makeSim, WEAPONS, BOTS } = require('./_sim.js');

const DT = 1 / 30;
const mk = (map, sim, diff, seed) => BOTS.create({ map, weapons: WEAPONS, difficulty: diff, seed, world: { los: sim.los } });

test('A* finds a path around the wall and every segment is walkable', () => {
  const map = stubMap(); const g = new BOTS.Grid(map.nav);
  const p = g.path({ x: -10, z: -15 }, { x: 10, z: -15 });
  assert.ok(p && p.length >= 2, 'path exists and bends');
  let prev = [-10, 0, -15];
  for (const q of p) { assert.ok(g.clear(prev[0], prev[2], q[0], q[2], 0), `segment ${prev} -> ${q} clear`); prev = q; }
  assert.ok(p.some((q) => q[2] > 10), 'goes through the gap at the far end');
  const last = p[p.length - 1]; assert.ok(Math.hypot(last[0] - 10, last[2] + 15) < 0.01);
});

test('A* returns direct path in open space and null when unreachable', () => {
  const map = stubMap(); const g = new BOTS.Grid(map.nav);
  const p = g.path({ x: -15, z: -15 }, { x: -5, z: -15 });
  assert.strictEqual(p.length, 1, 'string pulling collapses straight line');
  const walk = map.nav.walk.slice(); for (let z = 0; z < 40; z++) for (let x = 19; x <= 20; x++) walk[z * 40 + x] = 0;
  const g2 = new BOTS.Grid(Object.assign({}, map.nav, { walk }));
  assert.strictEqual(g2.path({ x: -10, z: -10 }, { x: 10, z: -10 }), null);
});

test('A* does not cut corners diagonally', () => {
  const w = 3, walk = new Uint8Array([1, 0, 1, 0, 1, 1, 1, 1, 1]);
  const g = new BOTS.Grid({ cell: 1, w, h: 3, ox: 0, oz: 0, walk });
  const p = g.path({ x: 0.5, z: 0.5 }, { x: 1.5, z: 1.5 });
  assert.strictEqual(p, null, '(0,0) is only diagonally connected, must be unreachable');
});

test('grid line of sight is blocked by walls', () => {
  const g = new BOTS.Grid(stubMap().nav);
  assert.strictEqual(g.clear(-10, -10, 10, -10), false);
  assert.strictEqual(g.clear(-10, 35 - 20, 10, 35 - 20), true);
});

test('patrolling bot moves around and never enters walls', () => {
  const map = stubMap(), sim = makeSim(map, 3);
  const sys = mk(map, sim, 'normal', 3);
  const e = sim.spawn('b1', 'b', -15, -15); sys.add({ id: 'b1', team: 'b' });
  let maxD = 0;
  for (let i = 0; i < 30 * 20; i++) {
    sim.step([{ sys }], DT);
    assert.ok(sim.grid.okWorld(e.pos.x, e.pos.z));
    maxD = Math.max(maxD, Math.hypot(e.pos.x + 15, e.pos.z + 15));
  }
  assert.ok(maxD > 10, 'wandered ' + maxD.toFixed(1) + 'm');
  assert.strictEqual(sys.debug('b1').state, 'patrol');
});

function reactionTime(diff, seed) {
  const map = stubMap(), sim = makeSim(map, seed);
  const sys = mk(map, sim, diff, seed);
  sim.spawn('b', 'b', -5, -10); sys.add({ id: 'b', team: 'b' });
  sim.spawn('p', 'a', -5, -18, { hp: 1e9, maxHp: 1e9 }); // 8m straight ahead (bot looks -Z)
  for (let i = 0; i < 30 * 5; i++) {
    const c = sim.step([{ sys }], DT).get('b');
    if (c && c.fire) return sim.time;
  }
  return Infinity;
}

test('bots fire only after reaction time; hard reacts faster than easy', () => {
  let easy = 0, hard = 0;
  for (let s = 1; s <= 5; s++) { easy += reactionTime('easy', s); hard += reactionTime('hard', s); }
  assert.ok(Number.isFinite(easy) && Number.isFinite(hard), 'both eventually fire');
  assert.ok(hard / 5 >= BOTS.DIFF.hard.reaction, 'not before reaction');
  assert.ok(hard < easy, `hard ${(hard / 5).toFixed(2)}s < easy ${(easy / 5).toFixed(2)}s`);
});

test('enemy behind a wall is not seen, noise makes the bot search', () => {
  const map = stubMap(), sim = makeSim(map, 4);
  const sys = mk(map, sim, 'normal', 4);
  const b = sim.spawn('b', 'b', -5, -10); sys.add({ id: 'b', team: 'b' });
  sim.spawn('p', 'a', 5, -10);
  for (let i = 0; i < 15; i++) sim.step([{ sys }], DT);
  assert.notStrictEqual(sys.debug('b').target, 'p');
  sys.onNoise({ x: 5, y: 0, z: -10 }, 30);
  for (let i = 0; i < 10; i++) sim.step([{ sys }], DT);
  assert.strictEqual(sys.debug('b').state, 'search');
  const d0 = Math.hypot(b.pos.x - 5, b.pos.z + 10);
  for (let i = 0; i < 30 * 4; i++) sim.step([{ sys }], DT);
  assert.ok(sim.grid.okWorld(b.pos.x, b.pos.z));
  assert.ok(b.pos.z > -5, 'heads around the wall toward the gap, z=' + b.pos.z.toFixed(1) + ' d0=' + d0.toFixed(1));
});

test('wounded bot retreats to cover out of sight', () => {
  const map = stubMap(), sim = makeSim(map, 5);
  const sys = mk(map, sim, 'hard', 5);
  const b = sim.spawn('b', 'b', -12, -4, { hp: 20 }); sys.add({ id: 'b', team: 'b' });
  const p = sim.spawn('p', 'a', -12, -16, { hp: 1e9, maxHp: 1e9, weapon: 'shotgun' });
  let retreated = false;
  for (let i = 0; i < 30 * 5; i++) {
    sim.step([{ sys }], DT);
    if (sys.debug('b').state === 'retreat') retreated = true;
  }
  assert.ok(retreated, 'entered retreat');
  const hidden = !sim.los({ x: p.pos.x, y: 1.6, z: p.pos.z }, { x: b.pos.x, y: 1, z: b.pos.z });
  assert.ok(hidden || Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) > 15, 'ended hidden or far away');
});

test('weapon choice depends on distance', () => {
  const map = stubMap(), sim = makeSim(map, 6);
  const near = mk(map, sim, 'normal', 6), far = mk(map, sim, 'normal', 6);
  sim.spawn('n', 'b', -15, -15); near.add({ id: 'n', team: 'b' });
  sim.spawn('f', 'c', 15, 18); far.add({ id: 'f', team: 'c' });
  sim.spawn('t', 'a', -15, -17, { hp: 1e9, maxHp: 1e9 });
  let wn = null, wf = null;
  const snapFor = () => sim.snapshot();
  for (let i = 0; i < 20; i++) {
    const s = snapFor();
    s.entities.push({ id: 't2', team: 'a', alive: true, hp: 100, maxHp: 100, pos: { x: 15, y: 0, z: -18 }, yaw: 0, pitch: 0, weapon: 'rifle' });
    const cn = near.update(DT, s).get('n'); const cf = far.update(DT, s).get('f');
    if (cn && cn.weapon) wn = cn.weapon; if (cf && cf.weapon) wf = cf.weapon;
  }
  assert.strictEqual(wn, 'shotgun', 'close range -> shotgun');
  assert.strictEqual(wf, 'sniper', 'long range -> sniper');
});

test('deterministic for the same seed', () => {
  const run = () => {
    const map = stubMap(), sim = makeSim(map, 9); const sys = mk(map, sim, 'normal', 9);
    const e = sim.spawn('b', 'b', 0, 15); sys.add({ id: 'b', team: 'b' });
    for (let i = 0; i < 200; i++) sim.step([{ sys }], DT);
    return [e.pos.x.toFixed(4), e.pos.z.toFixed(4)].join();
  };
  assert.strictEqual(run(), run());
});

function duel(a, b, seed) {
  const map = stubMap(), sim = makeSim(map, seed);
  const sa = mk(map, sim, a, seed * 3 + 1), sb = mk(map, sim, b, seed * 7 + 2);
  const A = sim.spawn('A', 'a', -15, -15); sa.add({ id: 'A', team: 'a' });
  const B = sim.spawn('B', 'b', 15, 15); sb.add({ id: 'B', team: 'b' });
  for (let i = 0; i < 30 * 90; i++) {
    sim.step([{ sys: sa }, { sys: sb }], DT);
    if (!A.alive || !B.alive) break;
  }
  return !A.alive ? 'B' : !B.alive ? 'A' : null;
}

test('bots find and fight each other; hard beats easy most of the time', () => {
  let hard = 0, easy = 0, draws = 0;
  for (let s = 1; s <= 12; s++) {
    const w = duel('hard', 'easy', s);
    if (w === 'A') hard++; else if (w === 'B') easy++; else draws++;
  }
  assert.ok(draws <= 3, `most duels finish (draws ${draws})`);
  assert.ok(hard > easy * 2, `hard ${hard} vs easy ${easy}`);
});

test('free-for-all: three bots with null team all engage', () => {
  const map = stubMap(), sim = makeSim(map, 11);
  const sys = mk(map, sim, 'normal', 11);
  for (const [id, x, z] of [['x', -15, -15], ['y', 15, 15], ['z', -15, 15]]) { sim.spawn(id, null, x, z); sys.add({ id, team: null }); }
  for (let i = 0; i < 30 * 90; i++) { sim.step([{ sys }], DT); if (sim.ents.filter((e) => e.alive).length === 1) break; }
  assert.ok(sim.ents.filter((e) => !e.alive).length >= 1, 'somebody died');
});

test('works with an engine-provided nav.path and world.ray', () => {
  const map = stubMap(); const g = new BOTS.Grid(map.nav);
  let called = 0;
  const nav = { path: (a, b) => { called++; return g.path({ x: a[0], z: a[2] }, { x: b[0], z: b[2] }); }, random: (r) => g.random(r) };
  const sys = BOTS.create({ map: { nav, cover: map.cover }, weapons: WEAPONS, world: { ray: () => null } });
  sys.add({ id: 'b', team: 'b' });
  const cmd = sys.update(DT, { time: 0, entities: [{ id: 'b', team: 'b', alive: true, hp: 100, maxHp: 100, pos: [-15, 0, -15], yaw: 0, pitch: 0, weapon: 'rifle' }] }).get('b');
  assert.ok(called > 0);
  assert.ok(Math.hypot(cmd.moveX, cmd.moveZ) > 0.5);
});

test('accuracy scales with difficulty (shots per kill on a static target at 20m)', () => {
  const spk = (d) => {
    let shots = 0, kills = 0;
    for (let s = 1; s <= 6; s++) {
      const map = stubMap(), sim = makeSim(map, s);
      const sys = mk(map, sim, d, s);
      const b = sim.spawn('b', 'b', -5, 18); b.weapons = ['rifle']; sys.add({ id: 'b', team: 'b' });
      const t = sim.spawn('t', 'a', -5, -2);
      for (let i = 0; i < 300 && t.alive; i++) sim.step([{ sys }], DT);
      shots += sim.shots.length; if (!t.alive) kills++;
    }
    return shots / Math.max(kills, 1);
  };
  const e = spk('easy'), n = spk('normal'), h = spk('hard');
  assert.ok(e > n && n > h, `easy ${e.toFixed(1)} > normal ${n.toFixed(1)} > hard ${h.toFixed(1)}`);
});

test('works with the core weapon table (dmg, rate in s/shot, pel, pr)', () => {
  const W = {
    ar: { auto: 1, dmg: 23, rate: 0.095, mag: 30, sp: 0.02, pr: 16 },
    smg: { auto: 1, dmg: 16, rate: 0.065, mag: 36, sp: 0.032, pr: 9 },
    sg: { dmg: 12, pel: 10, rate: 0.85, mag: 6, sp: 0.075, pr: 4 },
    sr: { dmg: 95, rate: 1.25, mag: 5, sp: 0.08, ads: 0, scope: 1, pr: 30 },
    rl: { proj: 1, dmg: 105, rate: 1, mag: 4, sp: 0.006, pr: 14 },
    pi: { dmg: 27, rate: 0.17, mag: 12, sp: 0.014, pr: 12 },
    kn: { melee: 1, auto: 1, dmg: 55, rate: 0.5, rng: 2.7, pr: 0 },
  };
  const pick = (dist, owned) => {
    const sys = BOTS.create({ map: stubMap(), weapons: W, difficulty: 'normal', seed: 1, world: { los: () => true } });
    sys.add({ id: 'b', team: 'b' });
    let w = null;
    for (let i = 0; i < 12; i++) {
      const c = sys.update(DT, { time: i * DT, entities: [
        { id: 'b', team: 'b', alive: true, hp: 100, maxHp: 100, pos: [-15, 0, -15], yaw: 0, pitch: 0, weapon: 'pi', weapons: owned, mag: 12 },
        { id: 'p', team: 'a', alive: true, hp: 100, maxHp: 100, pos: [-15, 0, -15 - dist], yaw: 0, pitch: 0, weapon: 'ar' }] }).get('b');
      if (c.weapon) w = c.weapon;
    }
    return w;
  };
  assert.strictEqual(pick(2.5, ['sg', 'pi', 'kn']), 'sg');
  assert.strictEqual(pick(30, ['sr', 'pi', 'kn']), 'sr');
  assert.strictEqual(pick(15, ['ar', 'pi', 'kn']), 'ar');
  assert.notStrictEqual(pick(20, ['smg', 'pi', 'kn']), 'kn');
});

test('still defines the global after the build strips module.exports', () => {
  const fs = require('fs'), vm = require('vm');
  const src = fs.readFileSync(require.resolve('./bots.js'), 'utf8').replace(/\bmodule\.exports\s*=[^;\n]*;?/g, '');
  const ctx = { Math, Map, Object, Array, Float32Array, Uint32Array, Int32Array, Uint8Array, Number };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(`'use strict';\n;${src}`, ctx);
  assert.strictEqual(typeof ctx.BOTS.create, 'function');
});

test('bots navigate and fight on every real map (src/maps)', (t) => {
  let M; try { M = require('../maps/maps.js'); } catch (e) { t.skip('maps module not present'); return; }
  let kills = 0, runs = 0;
  for (const id of M.ids) {
    const m = M.get(id), nav = M.nav(m);
    for (let s = 1; s <= 3; s++) {
      const sim = makeSim({ nav }, s);
      const mkb = (sd) => BOTS.create({ map: m, nav, weapons: WEAPONS, difficulty: 'normal', seed: sd, world: { los: (a, b) => M.los(m, a, b) } });
      const sa = mkb(s), sb = mkb(s + 50), a = m.spawns.a[0], b = m.spawns.b[0];
      const A = sim.spawn('A', 'a', a[0], a[2]); sa.add({ id: 'A', team: 'a' });
      const B = sim.spawn('B', 'b', b[0], b[2]); sb.add({ id: 'B', team: 'b' });
      let moved = 0;
      for (let i = 0; i < 30 * 60 && A.alive && B.alive; i++) {
        sim.step([{ sys: sa }, { sys: sb }], DT);
        assert.ok(sim.grid.okWorld(A.pos.x, A.pos.z), `${id}: bot stays on walkable ground`);
        moved = Math.max(moved, Math.hypot(A.pos.x - a[0], A.pos.z - a[2]));
      }
      assert.ok(moved > 5, `${id}: bot left its spawn (${moved.toFixed(1)} m)`);
      runs++; if (!A.alive || !B.alive) kills++;
    }
  }
  assert.ok(kills >= runs * 0.6, `duels end in a kill: ${kills}/${runs}`);
});

test('objective goal: bot walks to it and then stays near it', () => {
  const map = stubMap(), sim = makeSim(map, 5);
  const sys = mk(map, sim, 'normal', 5);
  const e = sim.spawn('b1', 'b', -15, -15, { goal: { x: 15, y: 0, z: 15, r: 4 } }); sys.add({ id: 'b1', team: 'b' });
  let reached = -1;
  for (let i = 0; i < 30 * 40; i++) {
    sim.step([{ sys }], DT);
    const d = Math.hypot(e.pos.x - 15, e.pos.z - 15);
    if (reached < 0 && d < 4) reached = i;
    if (reached >= 0 && i > reached + 60) assert.ok(d < 9, 'stays near the objective, ' + d.toFixed(1) + 'm');
  }
  assert.ok(reached >= 0, 'reached the objective');
});

test('urgent objective: a carrier keeps running home even with an enemy in sight', () => {
  const map = stubMap(), sim = makeSim(map, 6);
  const sys = mk(map, sim, 'normal', 6);
  const e = sim.spawn('c', 'b', -15, -15, { goal: { x: -15, y: 0, z: 15, r: 1.5, u: 1 } }); sys.add({ id: 'c', team: 'b' });
  sim.spawn('p', 'a', -10, -15, { hp: 1e9, maxHp: 1e9 });
  for (let i = 0; i < 30 * 20 && Math.hypot(e.pos.x + 15, e.pos.z - 15) > 2; i++) sim.step([{ sys }], DT);
  assert.ok(Math.hypot(e.pos.x + 15, e.pos.z - 15) <= 2, 'carrier got home');
});
