/* Rivals bot AI. Plain script, zero deps, renderer-agnostic.
 * Browser: defines global BOTS. Node: module.exports = BOTS.
 *
 * Conventions: meters, Y up, ground plane x/z. yaw 0 looks toward -Z and grows
 * counter-clockwise seen from above: forward = (-sin(yaw), 0, -cos(yaw)).
 * pitch > 0 looks up.
 *
 * Usage:
 *   const bots = BOTS.create({ map, world, weapons, difficulty: 'normal', seed: 1 });
 *   bots.add({ id: 'b1', team: 'b' });          // team null => free-for-all
 *   const cmds = bots.update(dt, snapshot);     // Map id -> command
 *   bots.onDamage(victimId, attackerId); bots.onNoise({x,y,z}, radius);
 *
 * map:   { nav:{cell,w,h,ox,oz,walk,y?, path?, random?}, cover?:[{x,z,nx,nz}],
 *          patrol?:[{x,z}] }
 * world: { los(a,b) -> true when the segment a->b is clear } (optional; falls back to nav grid)
 * snapshot: { time, entities:[{id,team,alive,hp,maxHp,pos:{x,y,z},vel?,yaw,pitch,eye?,
 *             weapon, weapons?:[id], ammo?, mag?, reloading?}] }
 * command:  { moveX, moveZ, sprint, jump, crouch, yaw, pitch, fire, reload, weapon }
 */
(function (root) {
  'use strict';

  // ---------- small math ----------
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const P = (v) => (Array.isArray(v) ? { x: v[0], y: v[1] || 0, z: v[2] } : v);
  const dist2 = (a, b) => { const dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz; };
  const yawOf = (dx, dz) => Math.atan2(-dx, -dz);

  function rngFrom(seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = (rng) => {
    const u = Math.max(1e-9, rng()), v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };

  // ---------- binary heap keyed by f ----------
  function Heap() { this.k = []; this.f = []; }
  Heap.prototype.push = function (key, f) {
    const K = this.k, F = this.f; let i = K.length; K.push(key); F.push(f);
    while (i > 0) { const p = (i - 1) >> 1; if (F[p] <= f) break; K[i] = K[p]; F[i] = F[p]; i = p; }
    K[i] = key; F[i] = f;
  };
  Heap.prototype.pop = function () {
    const K = this.k, F = this.f, top = K[0], lk = K.pop(), lf = F.pop(), n = K.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && F[c + 1] < F[c]) c++;
        if (F[c] >= lf) break;
        K[i] = K[c]; F[i] = F[c]; i = c;
      }
      K[i] = lk; F[i] = lf;
    }
    return top;
  };

  // ---------- grid navigation ----------
  function Grid(nav) {
    this.nav = nav; this.w = nav.w; this.h = nav.h; this.cell = nav.cell || 1;
    this.ox = nav.ox || 0; this.oz = nav.oz || 0; this.walk = nav.walk; this.y = nav.y || null;
    const n = this.w * this.h;
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Uint32Array(n);
    this.closed = new Uint32Array(n); this.run = 0;
  }
  Grid.prototype.cx = function (x) { return Math.floor((x - this.ox) / this.cell); };
  Grid.prototype.cz = function (z) { return Math.floor((z - this.oz) / this.cell); };
  Grid.prototype.ok = function (cx, cz) {
    return cx >= 0 && cz >= 0 && cx < this.w && cz < this.h && this.walk[cz * this.w + cx] > 0;
  };
  Grid.prototype.okWorld = function (x, z) { return this.ok(this.cx(x), this.cz(z)); };
  Grid.prototype.center = function (i) {
    const cx = i % this.w, cz = (i / this.w) | 0;
    return [this.ox + (cx + 0.5) * this.cell, this.y ? this.y[i] : 0, this.oz + (cz + 0.5) * this.cell];
  };
  // nearest walkable cell index to world x,z (spiral search)
  Grid.prototype.nearest = function (x, z) {
    const cx = this.cx(x), cz = this.cz(z);
    if (this.ok(cx, cz)) return cz * this.w + cx;
    const R = Math.max(this.w, this.h);
    for (let r = 1; r < R; r++) {
      let best = -1, bd = Infinity;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (this.ok(cx + dx, cz + dz)) { const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = (cz + dz) * this.w + cx + dx; } }
      }
      if (best >= 0) return best;
    }
    return -1;
  };
  // walkable straight line (supercover traversal, also checks a corridor of +-rad)
  Grid.prototype.clear = function (ax, az, bx, bz, rad) {
    if (rad) {
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, px = -dz / L * rad, pz = dx / L * rad;
      return this.clear(ax + px, az + pz, bx + px, bz + pz, 0) && this.clear(ax - px, az - pz, bx - px, bz - pz, 0) && this.clear(ax, az, bx, bz, 0);
    }
    const c = this.cell;
    let x = this.cx(ax), z = this.cz(az); const ex = this.cx(bx), ez = this.cz(bz);
    const dx = bx - ax, dz = bz - az;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(c / dx) : Infinity, tdz = dz !== 0 ? Math.abs(c / dz) : Infinity;
    const fx = (ax - this.ox) / c - x, fz = (az - this.oz) / c - z;
    let tmx = dx !== 0 ? (sx > 0 ? 1 - fx : fx) * tdx : Infinity;
    let tmz = dz !== 0 ? (sz > 0 ? 1 - fz : fz) * tdz : Infinity;
    for (let n = 0; n < 4096; n++) {
      if (!this.ok(x, z)) return false;
      if ((x === ex && z === ez) || Math.min(tmx, tmz) >= 1 - 1e-9) return true;
      if (Math.abs(tmx - tmz) < 1e-9) { // passing exactly through a corner: both sides must be open
        if (!this.ok(x + sx, z) || !this.ok(x, z + sz)) return false;
        x += sx; z += sz; tmx += tdx; tmz += tdz;
      } else if (tmx < tmz) { x += sx; tmx += tdx; } else { z += sz; tmz += tdz; }
    }
    return false;
  };
  // A* with octile heuristic, no corner cutting, then string pulling.
  Grid.prototype.path = function (a, b, rad) {
    a = P(a); b = P(b);
    const s = this.nearest(a.x, a.z), t = this.nearest(b.x, b.z);
    if (s < 0 || t < 0) return null;
    const w = this.w, run = ++this.run, G = this.g, FR = this.from, ST = this.stamp, CL = this.closed;
    const tx = t % w, tz = (t / w) | 0, SQ2 = Math.SQRT2;
    const hfn = (i) => { const dx = Math.abs(i % w - tx), dz = Math.abs(((i / w) | 0) - tz); return dx + dz + (SQ2 - 2) * Math.min(dx, dz); };
    const open = new Heap();
    ST[s] = run; G[s] = 0; FR[s] = -1; open.push(s, hfn(s));
    let found = s === t, iter = 0;
    while (!found && open.k.length && iter++ < 200000) {
      const i = open.pop();
      if (CL[i] === run) continue;
      CL[i] = run;
      if (i === t) { found = true; break; }
      const x = i % w, z = (i / w) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = x + dx, nz = z + dz;
        if (!this.ok(nx, nz)) continue;
        if (dx && dz && (!this.ok(x + dx, z) || !this.ok(x, z + dz))) continue;
        const j = nz * w + nx;
        if (CL[j] === run) continue;
        let cost = dx && dz ? SQ2 : 1;
        if (this.y) cost += Math.abs(this.y[j] - this.y[i]) * 2;
        const ng = G[i] + cost;
        if (ST[j] !== run || ng < G[j]) { ST[j] = run; G[j] = ng; FR[j] = i; open.push(j, ng + hfn(j)); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let i = t; i !== -1; i = FR[i]) cells.push(i);
    cells.reverse();
    const pts = cells.map((i) => this.center(i));
    pts[pts.length - 1] = [b.x, pts[pts.length - 1][1], b.z];
    if (!this.okWorld(b.x, b.z)) pts[pts.length - 1] = this.center(t);
    // string pulling: keep a point only if we can't see past it
    const out = [pts[0]]; let anchor = [a.x, 0, a.z], k = 0;
    while (k < pts.length - 1) {
      let far = k + 1;
      for (let j = pts.length - 1; j > k + 1; j--) {
        if (this.clear(anchor[0], anchor[2], pts[j][0], pts[j][2], rad == null ? 0.3 : rad)) { far = j; break; }
      }
      out.push(pts[far]); anchor = pts[far]; k = far;
    }
    out.shift(); // first point is the start cell itself
    return out.length ? out : [pts[pts.length - 1]];
  };
  Grid.prototype.random = function (rng) {
    for (let n = 0; n < 2000; n++) {
      const i = (rng() * this.w * this.h) | 0;
      if (this.walk[i] > 0) return this.center(i);
    }
    return this.center(this.nearest(this.ox + this.w * this.cell / 2, this.oz + this.h * this.cell / 2));
  };

  // ---------- difficulty presets ----------
  const DIFF = {
    easy: { reaction: 0.65, aimErr: 0.085, aimRate: 3.2, fov: 1.75, view: 38, hear: 0.6, lead: 0, fireTol: 1.6,
      strafe: 0.4, jumpChance: 0, retreatHp: 0.2, coverUse: 0.3, track: 0.6, head: 0, burst: 0.55, think: 0.25 },
    normal: { reaction: 0.42, aimErr: 0.05, aimRate: 6, fov: 2.1, view: 60, hear: 1, lead: 0.5, fireTol: 1.2,
      strafe: 0.75, jumpChance: 0.08, retreatHp: 0.3, coverUse: 0.65, track: 0.8, head: 0.25, burst: 0.8, think: 0.15 },
    hard: { reaction: 0.18, aimErr: 0.016, aimRate: 12, fov: 2.6, view: 90, hear: 1.4, lead: 1, fireTol: 1,
      strafe: 1, jumpChance: 0.18, retreatHp: 0.22, coverUse: 0.9, track: 0.95, head: 0.55, burst: 1, think: 0.08 },
  };

  // Default weapon stats used when the engine table lacks a field.
  const WDEF = { range: 40, damage: 20, fireRate: 6, auto: true, ideal: 15 };

  // ---------- system ----------
  function create(opts) {
    opts = opts || {};
    const map = opts.map || {};
    const navIn = opts.nav || map.nav;
    const grid = navIn && navIn.walk ? new Grid(navIn) : null;
    const rng = rngFrom(opts.seed == null ? 1 : opts.seed);
    const world = opts.world || {};
    const weapons = opts.weapons || {};
    const yawFn = opts.yawOf || yawOf;
    const D = Object.assign({}, DIFF[opts.difficulty] || DIFF.normal, opts.tune || {});
    const cover = (map.cover || (navIn && navIn.cover && navIn.cover.length && typeof navIn.cover[0] === 'object' ? navIn.cover : null) || []).map(P);
    const patrol = (map.patrol || []).map(P);
    const bots = new Map();
    const noises = [];
    let time = 0;

    const nav = {
      path(a, b) {
        if (navIn && typeof navIn.path === 'function') {
          const r = navIn.path([a.x, a.y || 0, a.z], [b.x, b.y || 0, b.z]);
          if (r) return r;
        }
        return grid ? grid.path(a, b) : [[b.x, b.y || 0, b.z]];
      },
      random() {
        if (patrol.length && rng() < 0.6) { const p = patrol[(rng() * patrol.length) | 0]; return { x: p.x, y: p.y || 0, z: p.z }; }
        if (navIn && typeof navIn.random === 'function') return P(navIn.random(rng));
        return grid ? P(grid.random(rng)) : { x: (rng() - 0.5) * 20, y: 0, z: (rng() - 0.5) * 20 };
      },
    };
    function los(a, b) {
      if (typeof world.los === 'function') return world.los([a.x, a.y, a.z], [b.x, b.y, b.z]);
      if (typeof world.ray === 'function') {
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1;
        const hit = world.ray([a.x, a.y, a.z], [dx / L, dy / L, dz / L], L);
        return !hit || hit.t >= L - 0.05;
      }
      return grid ? grid.clear(a.x, a.z, b.x, b.z, 0) : true;
    }
    // Accepts both the long field names and the core table (dmg, rate = s/shot, pel, pr, sp, rng, scope, proj).
    const wcache = {};
    function wstat(id) {
      if (wcache[id]) return wcache[id];
      const w = weapons[id] || {};
      const s = Object.assign({}, WDEF);
      s.damage = w.damage != null ? w.damage : w.dmg != null ? w.dmg : WDEF.damage;
      s.fireRate = w.fireRate != null ? w.fireRate : w.rate ? 1 / w.rate : WDEF.fireRate;
      s.pellets = w.pellets || w.pel || 1;
      s.auto = !!w.auto; s.melee = !!w.melee; s.proj = !!w.proj; s.shield = !!w.shield; s.pierce = !!w.pierce;
      if (w.burst) s.fireRate = w.burst / (w.rate + w.burst * (w.bi || 0.07));
      if (w.range != null) s.range = w.range;
      else if (s.melee) s.range = w.rng || 2.7;
      else if (w.scope) s.range = 150;
      else if (w.pr != null || w.sp != null) s.range = Math.min(120, Math.max((w.pr || 10) * 3, 0.6 / (w.sp || 0.02)));
      s.ideal = w.ideal != null ? w.ideal : w.pr != null ? Math.max(w.pr, s.melee ? 1 : 3) : Math.min(s.range * 0.3, 25);
      return (wcache[id] = s);
    }

    function add(o) {
      const b = {
        id: o.id, team: o.team == null ? null : o.team, state: 'patrol', stateT: 0,
        goal: null, path: null, pi: 0, repath: 0, stuckT: 0, lastPos: null,
        target: null, lastSeen: null, lastSeenT: -1e9, seenSince: -1, aware: 0,
        yaw: o.yaw || 0, pitch: 0, errX: 0, errY: 0, errT: 0,
        strafeDir: rng() < 0.5 ? -1 : 1, strafeT: 0, coverPt: null, coverT: 0,
        fireHeld: false, lastShot: -1e9, think: rng() * D.think, attacker: null, attackerT: -1e9,
        jumpCd: 0, wantWeapon: null, inited: false,
      };
      bots.set(o.id, b); return b;
    }
    function remove(id) { bots.delete(id); }
    function onDamage(victimId, attackerId) {
      const b = bots.get(victimId); if (!b) return;
      b.attacker = attackerId; b.attackerT = time;
    }
    function onNoise(pos, radius) { noises.push({ p: P(pos), r: radius || 20, t: time }); }

    const isEnemy = (b, e) => e.id !== b.id && e.alive !== false && (b.team == null || e.team == null || e.team !== b.team);
    const eyeOf = (e) => ({ x: e.pos.x, y: (e.pos.y || 0) + (e.eye == null ? 1.6 : e.eye), z: e.pos.z });

    function setState(b, s) { if (b.state !== s) { b.state = s; b.stateT = 0; b.path = null; } }

    function goTo(b, me, dest) {
      b.goal = { x: dest.x, y: dest.y || 0, z: dest.z };
      const p = nav.path(me.pos, b.goal);
      b.path = p ? p.map((q) => (Array.isArray(q) ? { x: q[0], y: q[1] || 0, z: q[2], f: q[3] || 0 } : q)) : null;
      b.pi = 0; b.repath = 1.5 + rng();
      return !!b.path;
    }

    // Steering along current path. Returns world move dir {x,z} and jump flag.
    function steer(b, me, dt) {
      if (!b.path || b.pi >= b.path.length) return { x: 0, z: 0, jump: false, done: true };
      let wp = b.path[b.pi];
      while (b.pi < b.path.length - 1 && dist2(me.pos, wp) < 0.5 * 0.5) wp = b.path[++b.pi];
      const dx = wp.x - me.pos.x, dz = wp.z - me.pos.z, L = Math.hypot(dx, dz);
      if (b.pi === b.path.length - 1 && L < 0.6) { b.path = null; return { x: 0, z: 0, jump: false, done: true }; }
      return { x: dx / (L || 1), z: dz / (L || 1), jump: wp.f === 1 && L < 1.5, done: false };
    }

    // Pick a cover point that hides us from `from` but isn't too far.
    function findCover(me, from) {
      let best = null, bs = Infinity;
      const cand = cover.length ? cover : [];
      if (!cand.length) for (let n = 0; n < 40; n++) { const r = grid ? P(grid.random(rng)) : nav.random(); cand.push(r); }
      const fromEye = { x: from.x, y: (from.y || 0) + 1.6, z: from.z };
      for (const c of cand) {
        const d = Math.sqrt(dist2(c, me.pos)); if (d > 22) continue;
        const toEnemy = Math.sqrt(dist2(c, from));
        if (toEnemy < 4) continue;
        const hidden = !los(fromEye, { x: c.x, y: (c.y || 0) + 1.0, z: c.z });
        // prefer hidden spots, close to us, away from enemy, behind our position
        const s = d + (hidden ? 0 : 30) - toEnemy * 0.3;
        if (s < bs) { bs = s; best = c; }
      }
      return best;
    }

    // is `e` holding a shield up towards `me`? (bullets from the front are blocked)
    function shieldToward(e, me) {
      if (!e || !e.weapon || !wstat(e.weapon).shield) return false;
      const dx = me.pos.x - e.pos.x, dz = me.pos.z - e.pos.z, L = Math.hypot(dx, dz) || 1;
      return (-Math.sin(e.yaw || 0) * dx - Math.cos(e.yaw || 0) * dz) / L > 0.3;
    }
    // opts: { shielded: target blocks our bullets, cover: we want to hide behind our own shield }
    function pickWeapon(me, dist, opts) {
      const owned = me.weapons && me.weapons.length ? me.weapons : Object.keys(weapons);
      if (!owned.length) return null;
      opts = opts || {};
      if (opts.cover) { const sh = owned.find((id) => wstat(id).shield); if (sh) return sh; }
      let best = me.weapon, bs = -Infinity;
      for (const id of owned) {
        const s = wstat(id);
        if (me.ammoOf && me.ammoOf[id] === 0) continue;
        const shot = s.damage * (s.pellets || 1);
        const val = shot * s.fireRate + shot * 1.5; // sustained dps + burst value
        let fit = dist > s.range ? 0.05 : 1 - Math.min(1, Math.abs(dist - s.ideal) / Math.max(s.ideal, 5)) * 0.6;
        if (s.melee && dist > s.range + 0.5) fit = 0;
        if (s.shield) fit *= 0.3; // a shield is for cover, not for trading hits
        // a raised shield eats bullets: explosives and the railgun go around/through it, a melee hit still lands a bit
        if (opts.shielded) fit *= s.proj || s.pierce ? 2.5 : s.melee ? 1.5 : 0.2;
        let score = val * fit;
        if (id === me.weapon) score *= 1.25; // hysteresis
        if (id === me.weapon && me.mag === 0 && me.ammo === 0) score = -1;
        if (score > bs) { bs = score; best = id; }
      }
      return best;
    }

    function perceive(b, me, ents) {
      const eye = eyeOf(me);
      let best = null, bs = Infinity;
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
      for (const e of ents) {
        if (!isEnemy(b, e)) continue;
        const dx = e.pos.x - me.pos.x, dz = e.pos.z - me.pos.z, d = Math.hypot(dx, dz);
        const attacked = b.attacker === e.id && time - b.attackerT < 1.5;
        if (d > D.view && !attacked) continue;
        const cosA = (dx * fx + dz * fz) / (d || 1);
        const inFov = d < 3 || cosA > Math.cos(D.fov / 2) || attacked || (b.target === e.id && time - b.lastSeenT < 0.6);
        if (!inFov) continue;
        const te = eyeOf(e), chest = { x: te.x, y: te.y - 0.5, z: te.z };
        if (!los(eye, te) && !los(eye, chest)) continue;
        const score = d * (1.6 - cosA * 0.6) * (b.target === e.id ? 0.6 : 1);
        if (score < bs) { bs = score; best = e; }
      }
      return best;
    }

    // game-mode objective (snapshot entity field `goal` = {x,y,z,r,u}): r = how close is close enough,
    // u = urgent (flag carrier, storm): keep walking there even in a fight, shooting on the move
    function goalOf(me) { const g = me.goal; return g && isFinite(g.x) && isFinite(g.z) ? g : null; }
    function farFromGoal(me, g) { return Math.sqrt(dist2(me.pos, g)) > (g.r || 2); }
    // a random walk target that stays near the objective (patrol inside the zone, guard the flag)
    function wanderPt(me) {
      const g = goalOf(me); if (!g) return nav.random();
      const r = Math.max(2, g.r || 2);
      for (let i = 0; i < 12; i++) { const q = P(nav.random()); if (Math.sqrt(dist2(q, g)) < r) return q; }
      const a = rng() * Math.PI * 2, k = rng() * r * 0.7;
      return { x: g.x + Math.cos(a) * k, y: g.y || 0, z: g.z + Math.sin(a) * k };
    }
    function goObjective(b, me, g) {
      if (b.state !== 'objective') setState(b, 'objective');
      if (!b.path || b.repath <= 0 || !b.goal || dist2(b.goal, g) > 2.25) goTo(b, me, g);
    }

    function think(b, me, ents, dt) {
      const goal = goalOf(me);
      const hpF = me.maxHp ? me.hp / me.maxHp : 1;
      const vis = perceive(b, me, ents);
      if (vis) {
        if (b.target !== vis.id || time - b.lastSeenT > 0.8) { b.seenSince = time; rollErr(b, true); }
        b.target = vis.id; b.lastSeen = { x: vis.pos.x, y: vis.pos.y || 0, z: vis.pos.z }; b.lastSeenT = time;
      }
      // got shot by someone we can't see: turn and investigate
      if (!vis && b.attacker != null && time - b.attackerT < 0.2) {
        const a = ents.find((e) => e.id === b.attacker);
        if (a && a.alive !== false) { b.lastSeen = { x: a.pos.x, y: a.pos.y || 0, z: a.pos.z }; b.lastSeenT = time - 0.5; b.target = a.id; }
      }
      // hearing
      if (!vis && b.state !== 'retreat' && b.state !== 'cover') {
        for (const n of noises) {
          if (time - n.t > 0.5) continue;
          if (Math.sqrt(dist2(n.p, me.pos)) < n.r * D.hear && rng() < 0.9) {
            b.lastSeen = n.p; b.lastSeenT = Math.max(b.lastSeenT, time - 1); b.target = b.target || null;
            if (b.state === 'patrol') setState(b, 'search');
          }
        }
      }
      const tgt = vis;
      if (!tgt) b.tgtShield = false;
      const reloading = me.reloading || (me.mag === 0);
      if (tgt) {
        const d = Math.sqrt(dist2(tgt.pos, me.pos));
        b.tgtShield = shieldToward(vis, me);
        b.wantWeapon = pickWeapon(me, d, { shielded: b.tgtShield, cover: b.state === 'retreat' && b.stateT < 4 });
        if (goal && goal.u && farFromGoal(me, goal)) { goObjective(b, me, goal); return; }
        if (hpF < D.retreatHp && b.state !== 'retreat' && rng() < D.coverUse + 0.2) {
          const c = findCover(me, tgt.pos);
          if (c) { setState(b, 'retreat'); b.coverPt = c; goTo(b, me, c); b.wantWeapon = pickWeapon(me, d, { cover: true }); return; }
        }
        if (reloading && b.state !== 'cover' && b.state !== 'retreat' && rng() < D.coverUse) {
          const c = findCover(me, tgt.pos);
          if (c && Math.sqrt(dist2(c, me.pos)) < 10) { setState(b, 'cover'); b.coverPt = c; goTo(b, me, c); return; }
        }
        if (b.state === 'retreat' && b.stateT < 4) return;
        if (b.state === 'cover' && reloading && b.stateT < 3) return;
        const ideal = wstat(me.weapon).ideal;
        if (d > Math.max(ideal * 1.4, 8)) { if (b.state !== 'chase') setState(b, 'chase'); }
        else if (b.state !== 'strafe') setState(b, 'strafe');
        if (b.state === 'chase' && (!b.path || b.repath <= 0)) goTo(b, me, tgt.pos);
        return;
      }
      // no visible target
      if (goal && goal.u && farFromGoal(me, goal)) { goObjective(b, me, goal); return; }
      if (b.state === 'retreat' || b.state === 'cover') {
        if (b.stateT > (b.state === 'retreat' ? 5 : 2.5) && !reloading) setState(b, b.lastSeen ? 'search' : 'patrol');
        return;
      }
      if (goal && farFromGoal(me, goal) && !(b.lastSeen && time - b.lastSeenT < 3)) { goObjective(b, me, goal); return; }
      if (b.lastSeen && time - b.lastSeenT < 8) {
        if (b.state !== 'search') { setState(b, 'search'); }
        if (!b.path || b.repath <= 0 || (b.goal && dist2(b.goal, b.lastSeen) > 4)) {
          if (dist2(me.pos, b.lastSeen) > 1.5) goTo(b, me, b.lastSeen);
          else { b.lastSeen = null; setState(b, 'patrol'); }
        }
        return;
      }
      b.lastSeen = null;
      if (b.state !== 'patrol') setState(b, 'patrol');
      if (!b.path) goTo(b, me, wanderPt(me));
      // pick best general-purpose weapon while idle
      if (!b.wantWeapon) b.wantWeapon = pickWeapon(me, 18);
    }

    function rollErr(b, fresh) {
      const k = fresh ? 2.2 : 1;
      b.errX = gauss(rng) * D.aimErr * k; b.errY = gauss(rng) * D.aimErr * 0.6 * k; b.errT = 0.25 + rng() * 0.5;
    }

    function updateBot(b, me, ents, dt) {
      if (!b.inited) { b.yaw = me.yaw || 0; b.pitch = me.pitch || 0; b.inited = true; }
      b.stateT += dt; b.repath -= dt; b.think -= dt; b.jumpCd -= dt; b.errT -= dt;
      if (b.think <= 0) { b.think = D.think; think(b, me, ents, dt); }
      const cmd = { moveX: 0, moveZ: 0, sprint: false, jump: false, crouch: false, yaw: b.yaw, pitch: b.pitch, fire: false, reload: false, weapon: null };
      const tgt = b.target != null ? ents.find((e) => e.id === b.target && e.alive !== false) : null;
      const seeing = tgt && time - b.lastSeenT < D.think * 1.5 + 0.05;
      // movement
      let mv = steer(b, me, dt);
      if (b.state === 'strafe' && seeing) {
        b.strafeT -= dt;
        if (b.strafeT <= 0) { b.strafeDir = rng() < 0.5 ? -1 : 1; b.strafeT = 0.35 + rng() * 0.9 / D.strafe; }
        const dx = tgt.pos.x - me.pos.x, dz = tgt.pos.z - me.pos.z, L = Math.hypot(dx, dz) || 1;
        const ideal = wstat(me.weapon).ideal;
        // against a raised shield: close in and circle around it to get a side shot
        const fwd = b.tgtShield ? (L > 4 ? 0.6 : 0) : L > ideal ? 0.5 : L < ideal * 0.5 ? -0.5 : 0;
        let sx = (-dz / L) * b.strafeDir * D.strafe + (dx / L) * fwd, sz = (dx / L) * b.strafeDir * D.strafe + (dz / L) * fwd;
        if (grid && !grid.okWorld(me.pos.x + sx * 0.8, me.pos.z + sz * 0.8)) { b.strafeDir *= -1; sx = -sx; sz = -sz; }
        mv = { x: sx, z: sz, jump: false };
        if (D.jumpChance && b.jumpCd <= 0 && rng() < D.jumpChance * dt * 4) { mv.jump = true; b.jumpCd = 1.2; }
      } else if (mv.done) {
        if (b.state === 'patrol') goTo(b, me, wanderPt(me));
        else if (b.state === 'objective') setState(b, 'patrol');
      }
      // stuck detection
      if (b.lastPos && (mv.x || mv.z)) {
        const moved = Math.sqrt(dist2(b.lastPos, me.pos));
        b.stuckT = moved < 0.6 * dt ? b.stuckT + dt : Math.max(0, b.stuckT - dt);
        if (b.stuckT > 0.7) { mv.jump = true; b.stuckT = 0; if (b.goal) goTo(b, me, b.state === 'patrol' ? wanderPt(me) : b.goal); }
      }
      b.lastPos = { x: me.pos.x, y: me.pos.y || 0, z: me.pos.z };
      const ml = Math.hypot(mv.x, mv.z);
      if (ml > 1) { mv.x /= ml; mv.z /= ml; }
      cmd.moveX = mv.x; cmd.moveZ = mv.z; cmd.jump = !!mv.jump;
      cmd.sprint = (b.state === 'chase' || b.state === 'retreat' || b.state === 'patrol' || b.state === 'objective') && (!seeing || (me.goal && me.goal.u));
      cmd.crouch = b.state === 'cover' && !mv.x && !mv.z;
      // aim
      let dyaw, dpitch;
      if (seeing) {
        const ey = eyeOf(me), te = eyeOf(tgt);
        const lead = D.lead * Math.min(0.25, Math.sqrt(dist2(tgt.pos, me.pos)) / 120);
        const v = tgt.vel || { x: 0, y: 0, z: 0 };
        const ws_ = wstat(me.weapon);
        const aimY = ws_.proj ? (tgt.pos.y || 0) + 0.2 : te.y - (rng() < D.head ? 0.05 : 0.45); // rockets: aim at the feet
        const ax = te.x + v.x * lead - ey.x, az = te.z + v.z * lead - ey.z, ay = aimY + (v.y || 0) * lead - ey.y;
        if (b.errT <= 0) rollErr(b, false);
        // error shrinks as we keep tracking
        const tracking = Math.min(1, (time - b.seenSince) / 1.5) * D.track;
        dyaw = yawFn(ax, az) + b.errX * (1 - tracking * 0.7);
        dpitch = Math.atan2(ay, Math.hypot(ax, az)) + b.errY * (1 - tracking * 0.7);
      } else if (mv.x || mv.z) {
        dyaw = yawFn(mv.x, mv.z); dpitch = 0;
        if (b.lastSeen && b.state === 'search') dyaw = yawFn(b.lastSeen.x - me.pos.x, b.lastSeen.z - me.pos.z);
      } else if (b.lastSeen) {
        dyaw = yawFn(b.lastSeen.x - me.pos.x, b.lastSeen.z - me.pos.z); dpitch = 0;
      } else { dyaw = b.yaw; dpitch = 0; }
      const rate = D.aimRate * (seeing ? 1 : 0.6) * dt;
      const ey_ = wrap(dyaw - b.yaw);
      b.yaw = wrap(b.yaw + clamp(ey_, -rate, rate));
      b.pitch = clamp(b.pitch + clamp(dpitch - b.pitch, -rate, rate), -1.45, 1.45);
      cmd.yaw = b.yaw; cmd.pitch = b.pitch;
      // fire decision
      if (seeing) {
        const d = Math.sqrt(dist2(tgt.pos, me.pos));
        const ws = wstat(me.weapon);
        const tol = Math.atan2(0.45 * D.fireTol, Math.max(d, 1)) + Math.abs(b.errX) * 0.5;
        const aimed = Math.abs(wrap(dyaw - b.yaw)) < tol + Math.abs(b.errX) && Math.abs(dpitch - b.pitch) < tol * 1.5 + Math.abs(b.errY);
        const reacted = time - b.seenSince >= D.reaction;
        const inRange = d <= ws.range * 1.1;
        const canShoot = reacted && aimed && inRange && !me.reloading && me.mag !== 0;
        if (canShoot && rng() < D.burst + (1 - D.burst) * 0.5) {
          if (ws.auto) cmd.fire = true;
          else if (time - b.lastShot >= 1 / ws.fireRate) { cmd.fire = !b.fireHeld; }
        }
      }
      if (cmd.fire) b.lastShot = time;
      b.fireHeld = cmd.fire;
      if (!me.reloading && me.mag === 0 && (me.ammo == null || me.ammo > 0)) cmd.reload = true;
      if (!seeing && !me.reloading && me.mag != null && me.magSize && me.mag < me.magSize * 0.4 && (me.ammo == null || me.ammo > 0)) cmd.reload = true;
      if (b.wantWeapon && b.wantWeapon !== me.weapon) cmd.weapon = b.wantWeapon;
      return cmd;
    }

    function update(dt, snap) {
      dt = Math.min(Math.max(dt || 0, 0), 0.1);
      time = snap && snap.time != null ? snap.time : time + dt;
      const ents = (snap && snap.entities || []).map((e) => Object.assign({}, e, { pos: P(e.pos), vel: e.vel ? P(e.vel) : null }));
      const out = new Map();
      for (const [id, b] of bots) {
        const me = ents.find((e) => e.id === id);
        if (!me || me.alive === false) { b.path = null; b.target = null; b.state = 'patrol'; b.inited = false; continue; }
        out.set(id, updateBot(b, me, ents, dt));
      }
      while (noises.length && time - noises[0].t > 1) noises.shift();
      return out;
    }

    function debug(id) {
      const b = bots.get(id); if (!b) return null;
      return { state: b.state, target: b.target, path: b.path, lastSeen: b.lastSeen, yaw: b.yaw, pitch: b.pitch };
    }

    return { add, remove, update, onDamage, onNoise, debug, difficulty: D, grid, nav, los, get bots() { return bots; } };
  }

  const BOTS = { create, Grid, DIFF, rng: rngFrom, yawOf, wrap };
  root.BOTS = BOTS;
  if (typeof module === 'object') { module.exports = BOTS; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
