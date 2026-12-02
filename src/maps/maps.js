// Rivals arena maps + navigation. Plain script, defines global MAPS.
// Units: meters, Y up, ground top at y=0, map spans x in [-W/2,W/2], z in [-D/2,D/2].
// Box: [x0,y0,z0,x1,y1,z1,mat]  (static AABB, the only collision geometry).
// Yaw: radians, 0 = facing -Z, CCW (PI = facing +Z).
// Team 'a' spawns at -Z, team 'b' at +Z; every map is point-symmetric for fairness.
var MAPS = (function () {
  'use strict';
  var PI = Math.PI;

  // ---------- builder ----------
  function B(W, D, wallH, wallMat) {
    var bx = [];
    var b = {
      boxes: bx,
      box: function (x0, y0, z0, x1, y1, z1, m) {
        bx.push([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), m]);
        return b;
      },
      // box + its 180-degree rotated copy (team symmetry)
      sym: function (x0, y0, z0, x1, y1, z1, m) {
        b.box(x0, y0, z0, x1, y1, z1, m);
        return b.box(-x0, y0, -z0, -x1, y1, -z1, m);
      },
      // 4 copies mirrored across X and Z
      quad: function (x0, y0, z0, x1, y1, z1, m) {
        b.box(x0, y0, z0, x1, y1, z1, m); b.box(-x0, y0, z0, -x1, y1, z1, m);
        b.box(x0, y0, -z0, x1, y1, -z1, m); return b.box(-x0, y0, -z0, -x1, y1, -z1, m);
      },
      // stairs: (x,z) = center of the TOP edge (where they meet the platform), climbing toward dir [dx,dz]
      // up to height h from y0. Steps are 0.5 deep, rise <= 0.3. f = box function (b.box / b.sym / b.quad)
      stairs: function (f, x, z, dx, dz, h, w, m, y0) {
        y0 = y0 || 0;
        var n = Math.ceil(h / 0.3), r = h / n, k;
        for (k = 1; k <= n; k++) {
          var s0 = -(n - k + 1) * 0.5, s1 = -(n - k) * 0.5, top = y0 + r * k;
          if (dx) f(x + dx * s0, y0, z - w / 2, x + dx * s1, top, z + w / 2, m);
          else f(x - w / 2, y0, z + dz * s0, x + w / 2, top, z + dz * s1, m);
        }
        return b;
      },
      // container-like crate: center x,z, size sx,sz, height h, base y
      crate: function (f, x, z, sx, sz, h, m, y) {
        y = y || 0;
        return f(x - sx / 2, y, z - sz / 2, x + sx / 2, y + h, z + sz / 2, m);
      }
    };
    // boundary walls are always boxes 0..3
    var hw = W / 2, hd = D / 2, t = 1;
    b.box(-hw - t, 0, -hd - t, hw + t, wallH, -hd, wallMat);
    b.box(-hw - t, 0, hd, hw + t, wallH, hd + t, wallMat);
    b.box(-hw - t, 0, -hd, -hw, wallH, hd, wallMat);
    b.box(hw, 0, -hd, hw + t, wallH, hd, wallMat);
    return b;
  }

  // spawns: list of [x,y,z] for team a (at -Z, facing +Z); team b gets the rotated copies.
  // ffa: [x,y,z,yaw], each also mirrored. Result {a:[[x,y,z,yaw]],b:[...],ffa:[...]}
  function teamSpawns(list, ffa) {
    var s = { a: [], b: [], ffa: [] };
    list.forEach(function (p) { s.a.push([p[0], p[1], p[2], PI]); s.b.push([-p[0], p[1], -p[2], 0]); });
    ffa.forEach(function (p) {
      var y = p[3] || 0;
      s.ffa.push([p[0], p[1], p[2], y], [-p[0], p[1], -p[2], (y + PI) % (2 * PI)]);
    });
    return s;
  }
  function sky(top, horizon, sun, sunColor, fog) { return { top: top, horizon: horizon, sun: sun, sunColor: sunColor, fog: fog }; }
  function symPickups(list) {
    var r = [];
    list.forEach(function (p) {
      r.push({ x: p[0], y: p[1], z: p[2], kind: p[3] });
      if (p[0] || p[2]) r.push({ x: -p[0], y: p[1], z: -p[2], kind: p[3] });
    });
    return r;
  }

  // objective points (CTF flags, safes/vaults, a central point). Given for team a (-Z); team b gets the rotated copy.
  // big: map is large enough for a 10-player showdown.
  function objs(flag, safe, mid, big) {
    var r = function (p) { return [-p[0], p[1], -p[2]]; };
    return { flag: { a: flag, b: r(flag) }, safe: { a: safe, b: r(safe) }, mid: mid || [0, 0, 0], big: !!big };
  }

  // ---------- maps ----------
  var DEFS = {};

  // Plaza: town square, fountain in the middle, terraces near spawns, side rooftops.
  DEFS.plaza = function () {
    var W = 56, D = 56, b = B(W, D, 7, 'brick');
    // fountain
    b.box(-4.5, 0, -4.5, 4.5, 0.3, 4.5, 'tiles');
    b.box(-3.5, 0.3, -3.5, 3.5, 0.6, 3.5, 'tiles');
    b.box(-3.5, 0.6, -3.5, 3.5, 1.1, -3.0, 'concrete').box(-3.5, 0.6, 3.0, 3.5, 1.1, 3.5, 'concrete');
    b.box(-3.5, 0.6, -3.0, -3.0, 1.1, 3.0, 'concrete').box(3.0, 0.6, -3.0, 3.5, 1.1, 3.0, 'concrete');
    b.box(-0.8, 0.6, -0.8, 0.8, 3.0, 0.8, 'concrete').box(-1.6, 3.0, -1.6, 1.6, 3.4, 1.6, 'metal');
    // corner buildings
    b.quad(17, 0, 17, 28, 7, 28, 'brick');
    // team terraces with front stairs and parapet
    b.sym(-9, 0, -21, 9, 2.1, -16.5, 'concrete');
    b.stairs(b.sym, -4.5, -16.5, 0, -1, 2.1, 3, 'concrete');
    b.stairs(b.sym, 4.5, -16.5, 0, -1, 2.1, 3, 'concrete');
    b.sym(-9, 2.1, -16.5, -6, 3.1, -16.2, 'concrete').sym(-3, 2.1, -16.5, 3, 3.1, -16.2, 'concrete').sym(6, 2.1, -16.5, 9, 3.1, -16.2, 'concrete');
    // side rooftops (point-symmetric), reached by stairs along X
    b.sym(-28, 0, -14, -20, 3.2, -6, 'brick');
    b.stairs(b.sym, -20, -12.5, -1, 0, 3.2, 2.4, 'concrete');
    b.sym(-20, 3.2, -6.3, -16, 4.2, -6, 'brick');
    // arcade pillars along the sides
    for (var z = -2; z <= 14; z += 4) b.sym(-21, 0, z, -20, 4.5, z + 1, 'concrete');
    // market stalls and crates (cover)
    b.quad(7, 0, 6.5, 11, 1.15, 7.5, 'wood').quad(7, 1.15, 7.2, 7.3, 2.8, 7.5, 'wood').quad(10.7, 1.15, 7.2, 11, 2.8, 7.5, 'wood');
    b.quad(7, 2.8, 6.2, 11, 3.0, 7.6, 'teamRed');
    b.sym(12.5, 0, -2, 14, 1.5, -0.5, 'wood').sym(12.7, 1.5, -1.8, 13.8, 2.6, -0.7, 'wood');
    b.sym(-15, 0, 2, -13.5, 1.2, 4, 'wood');
    b.quad(4.5, 0, 13, 5.5, 3.5, 14, 'concrete');
    b.sym(-14, 0, -24, -12, 1.2, -19, 'concrete').sym(12, 0, -24, 14, 1.2, -19, 'concrete');
    return {
      name: 'Plaza', size: [W, D], ground: 'tiles', sky: sky([0.31, 0.56, 0.88], [0.81, 0.89, 0.98], [0.45, 0.8, 0.35], [1, 0.95, 0.85], 0.006), b: b,
      spawns: teamSpawns([[0, 0, -25], [-5, 0, -25], [5, 0, -25], [-15, 0, -26], [15, 0, -26], [0, 2.1, -19]],
        [[-24, 0, 0, -PI / 2], [-24, 3.2, -10, -PI / 2], [10, 0, 0, PI / 2], [-6, 0, 10, PI], [-11, 0, 24, 0]]),
      pickups: symPickups([[0, 0.3, -4, 'hp'], [-24, 3.2, -8, 'ammo'], [13, 0, 10, 'hp'], [0, 2.1, -18, 'ammo']]),
      obj: objs([0, 2.1, -19.5], [-8, 0, -25.5], [0, 0.3, -4])
    };
  };

  // Docks: port with container stacks, an open warehouse in the middle and a crane.
  DEFS.docks = function () {
    var W = 64, D = 44, b = B(W, D, 6, 'metal'), C = 'teamRed', K = 'teamBlue';
    // central open warehouse with doorways on every side
    b.box(-7, 0, -5, -1.6, 4.5, -4.6, 'metal').box(1.6, 0, -5, 7, 4.5, -4.6, 'metal');
    b.box(-7, 0, 4.6, -1.6, 4.5, 5, 'metal').box(1.6, 0, 4.6, 7, 4.5, 5, 'metal');
    b.box(-7, 0, -4.6, -6.6, 4.5, -1.5, 'metal').box(-7, 0, 1.5, -6.6, 4.5, 4.6, 'metal');
    b.box(6.6, 0, -4.6, 7, 4.5, -1.5, 'metal').box(6.6, 0, 1.5, 7, 4.5, 4.6, 'metal');
    b.box(-7, 4.5, -5, 7, 4.8, 5, 'metal');
    b.sym(-3, 0, -2.5, -1, 1.2, -1, 'wood').sym(2, 0, 1, 4.5, 1.0, 2.5, 'wood');
    // container stacks near each base: 2 high, stairs to the top
    b.crate(b.sym, -20, -12, 6, 2.5, 2.6, C).crate(b.sym, -20, -9.5, 6, 2.5, 2.6, K);
    b.crate(b.sym, -20, -10.75, 6, 5, 2.6, 'metal', 2.6);
    b.stairs(b.sym, -20, -8.25, 0, -1, 5.2, 2, 'metal');
    b.crate(b.sym, -9, -16, 2.5, 6, 2.6, K).crate(b.sym, 9, -14, 6, 2.5, 2.6, C);
    b.crate(b.sym, 22, -14, 2.5, 6, 2.6, C).crate(b.sym, 26, -6, 6, 2.5, 2.6, K).crate(b.sym, 26, -6, 6, 2.5, 2.6, C, 2.6);
    b.crate(b.sym, -28, 0, 2.5, 6, 2.6, K);
    b.crate(b.sym, 14, -3, 6, 2.5, 2.6, 'metal');
    b.crate(b.sym, -13, 3, 1.5, 1.5, 1.5, 'wood').crate(b.sym, -11.5, 3.2, 1.2, 1.2, 1.2, 'wood');
    b.crate(b.sym, 0, -12, 1.5, 1.5, 1.5, 'wood').crate(b.sym, 2, -18, 1.5, 1.5, 1.5, 'wood');
    // crane: two legs and a gantry above the warehouse (not walkable)
    b.sym(-1, 0, -10, 1, 9, -8, 'metal').box(-1, 9, -10, 1, 10, 10, 'metal');
    // low dock edge bollards
    for (var x = -28; x <= 28; x += 8) b.sym(x, 0, -21.5, x + 0.6, 0.8, -20.9, 'metal');
    return {
      name: 'Docks', size: [W, D], ground: 'concrete', sky: sky([0.42, 0.55, 0.69], [0.87, 0.89, 0.92], [-0.5, 0.75, 0.4], [0.95, 0.95, 1], 0.009), b: b,
      spawns: teamSpawns([[0, 0, -19], [-6, 0, -19], [6, 0, -19], [-14, 0, -19], [14, 0, -19], [-20, 5.2, -11]],
        [[-25, 0, 9.5, PI], [0, 0, 0, PI / 2], [14, 0, 8, 0], [-30, 0, -10, -PI / 2], [12, 0, 19, 0]]),
      pickups: symPickups([[0, 0, 0, 'hp'], [-20, 5.2, -11, 'ammo'], [-28, 0, 10, 'hp'], [14, 0, -8, 'ammo']]),
      obj: objs([-1, 0, -18.5], [-26, 0, -18], [0, 0, 0])
    };
  };

  // Temple: raised temple platform in the center, colonnades and side ledges.
  DEFS.temple = function () {
    var W = 52, D = 52, b = B(W, D, 8, 'brick'), z;
    b.box(-7, 0, -7, 7, 2.1, 7, 'brick');
    b.stairs(b.sym, 0, -7, 0, 1, 2.1, 4, 'brick');
    b.stairs(b.sym, -7, 0, 1, 0, 2.1, 4, 'brick');
    b.quad(4.5, 2.1, 4.5, 5.7, 7, 5.7, 'concrete');
    b.box(-6.5, 7, -6.5, 6.5, 7.6, 6.5, 'tiles');
    b.box(-1, 2.1, -1, 1, 3.1, 1, 'metal');
    b.quad(1.8, 2.1, 6, 3.5, 3.1, 6.6, 'brick');
    // colonnades
    for (z = 2; z <= 18; z += 4) b.quad(14, 0, z, 15.2, 6, z + 1.2, 'concrete');
    b.quad(13.6, 6, 1.6, 15.6, 6.6, 19.6, 'tiles');
    // ruined walls
    b.sym(-20, 0, -4, -19, 2.4, 4, 'brick').sym(19, 0, -14, 22, 1.4, -13, 'brick');
    b.sym(-9, 0, -18, -4, 1.3, -17, 'brick').sym(4, 0, -21, 5, 2.4, -16, 'brick');
    // side ledges with stairs
    b.sym(-26, 0, -22, -20, 3, -8, 'brick');
    b.stairs(b.sym, -20, -9.5, -1, 0, 3, 2.5, 'brick');
    b.sym(-20.3, 3, -22, -20, 4, -12, 'brick');
    // statues/blocks
    b.quad(9, 0, 22, 11, 3, 24, 'concrete').sym(-3, 0, 24.5, 3, 1, 25.5, 'brick');
    return {
      name: 'Temple', size: [W, D], ground: 'sand', sky: sky([0.23, 0.35, 0.61], [1, 0.72, 0.52], [0.6, 0.42, -0.45], [1.05, 0.85, 0.65], 0.008), b: b,
      spawns: teamSpawns([[0, 0, -22.5], [-6, 0, -22.5], [6, 0, -22.5], [-16, 0, -24], [16, 0, -23], [-23, 3, -16]],
        [[0, 2.1, -4, PI], [-22, 0, 4, -PI / 2], [10, 0, -10, PI], [22, 0, 6, PI / 2], [-10, 0, 14, 0]]),
      pickups: symPickups([[0, 2.1, -3, 'hp'], [-23, 3, -18, 'ammo'], [-12, 0, 10, 'hp'], [20, 0, -20, 'ammo']]),
      obj: objs([0, 0, -22.5], [-7.5, 0, -24.6], [0, 2.1, 3])
    };
  };

  // Range: training ground with watchtowers, a bunker, barriers and sandbags.
  DEFS.range = function () {
    var W = 60, D = 40, b = B(W, D, 5, 'concrete'), x;
    // central bunker with walkable roof
    b.box(-5, 0, -3, -1.4, 2.6, -2.6, 'concrete').box(1.4, 0, -3, 5, 2.6, -2.6, 'concrete');
    b.box(-5, 0, 2.6, -1.4, 2.6, 3, 'concrete').box(1.4, 0, 2.6, 5, 2.6, 3, 'concrete');
    b.box(-5, 0, -2.6, -4.6, 2.6, 2.6, 'concrete').box(4.6, 0, -2.6, 5, 2.6, 2.6, 'concrete');
    b.box(-5, 2.6, -3, 5, 2.9, 3, 'concrete');
    b.stairs(b.sym, 5, 1.5, -1, 0, 2.9, 2, 'metal');
    // watchtowers
    b.sym(-24, 3, -14, -19, 3.3, -9, 'metal');
    b.sym(-24, 0, -14, -23.6, 3, -13.6, 'metal').sym(-19.4, 0, -14, -19, 3, -13.6, 'metal');
    b.sym(-24, 0, -9.4, -23.6, 3, -9, 'metal').sym(-19.4, 0, -9.4, -19, 3, -9, 'metal');
    b.stairs(b.sym, -19, -12.75, -1, 0, 3.3, 1.6, 'metal');
    b.sym(-24, 3.3, -9.2, -19, 4.3, -9, 'metal').sym(-24, 3.3, -14, -23.8, 4.3, -9, 'metal');
    // jersey barriers and sandbags
    b.sym(-14, 0, -6, -9, 1.1, -5.4, 'concrete').sym(9, 0, -9, 14, 1.1, -8.4, 'concrete');
    b.sym(-3, 0, -9, 3, 1.2, -8, 'sand').sym(18, 0, -2, 19, 1.2, 4, 'sand');
    b.sym(-29.5, 0, -2, -26, 1.2, -1, 'sand').sym(23, 0, -16, 24, 1.2, -12, 'sand');
    // target boards
    for (x = -12; x <= 12; x += 6) b.sym(x - 0.8, 0, 13, x + 0.8, 2, 13.2, 'wood');
    // plastic training walls
    b.sym(-16, 0, 6, -15.6, 2.6, 12, 'plastic').sym(-22, 0, 1, -17, 2.6, 1.4, 'plastic');
    b.sym(26, 0, 6, 29, 2, 9, 'teamBlue');
    return {
      name: 'Range', size: [W, D], ground: 'grass', sky: sky([0.23, 0.55, 0.87], [0.9, 0.96, 1], [0.3, 0.85, 0.4], [1, 1, 1], 0.005), b: b,
      spawns: teamSpawns([[0, 0, -17], [-6, 0, -17], [6, 0, -17], [-12, 0, -17], [12, 0, -17], [-21.5, 3.3, -11.5]],
        [[0, 0, 0, PI / 2], [0, 2.9, 0, PI], [-27, 0, 6, PI], [12, 0, -3, -PI / 2], [-7, 0, 10, 0]]),
      pickups: symPickups([[0, 0, 0, 'hp'], [0, 2.9, 0, 'ammo'], [-21.5, 3.3, -11.5, 'ammo'], [-27, 0, 8, 'hp']]),
      obj: objs([0, 0, -17], [9, 0, -18.5], [0, 2.9, 0])
    };
  };

  // Station: two raised platforms across the map, trains parked on the tracks between them, footbridges at the ends.
  DEFS.station = function () {
    var W = 64, D = 44, b = B(W, D, 7, 'tilesBlue'), x;
    // platforms (1.1 m: jump up from the tracks) and stairs from each concourse
    b.sym(-32, 0, -15, 32, 1.1, -6.2, 'tiles');
    [-16, 0, 16].forEach(function (x) { b.stairs(b.sym, x, -15, 0, 1, 1.1, 3, 'concrete'); });
    b.sym(-32, 0, -6.6, 32, 1.12, -6.2, 'hazard');
    // rails
    b.sym(-32, 0, -4.1, 32, 0.12, -3.9, 'metal').sym(-32, 0, -2.1, 32, 0.12, -1.9, 'metal');
    // parked trains with a maintenance stair up to the roof
    b.sym(-14, 0, -4.6, 4, 2.9, -1.4, 'teamYellow').sym(-14, 2.9, -4.6, 4, 3.2, -1.4, 'metal');
    b.stairs(b.sym, -14, -3, 1, 0, 3.2, 2, 'metal');
    b.sym(-1, 3.2, -4.4, 0.6, 3.9, -3.4, 'metal');
    // platform pillars, kiosks and benches
    for (x = -20; x <= 20; x += 8) b.sym(x - 0.4, 1.1, -11.4, x + 0.4, 6.5, -10.6, 'concrete');
    b.sym(-7, 1.1, -13.4, -4.5, 3.1, -11.8, 'plastic').sym(9, 1.1, -9.6, 11.5, 2.9, -7.8, 'plastic');
    b.sym(-16.5, 1.1, -8.4, -13.5, 1.6, -7.8, 'wood').sym(2.5, 1.1, -14.4, 5.5, 1.6, -13.8, 'wood');
    // footbridges over the tracks at both ends, stairs at both sides
    b.sym(26, 4, -10, 29, 4.2, 10, 'metal');
    b.stairs(b.sym, 26, -9, 1, 0, 3.1, 2, 'metal', 1.1).stairs(b.sym, 26, 9, 1, 0, 3.1, 2, 'metal', 1.1);
    b.sym(26, 4.2, -5.5, 26.2, 5.2, 5.5, 'metal').sym(28.8, 4.2, -5.5, 29, 5.2, 5.5, 'metal');
    // cover on the tracks
    b.sym(-26, 0, -3.5, -24.5, 1.2, -2, 'wood').sym(-24.2, 0, -3.3, -23.2, 0.9, -2.3, 'wood');
    b.sym(9, 0, -5, 12, 1.1, -4.2, 'sand').sym(-30, 0, -1, -27, 1.1, -0.2, 'sand');
    // concourse: ticket machines, planters, gates
    b.sym(-31.5, 0, -21, -29.5, 2.2, -19, 'metal').sym(-8.5, 0, -22, -6.5, 2, -21.4, 'metal').sym(6.5, 0, -22, 8.5, 2, -21.4, 'metal');
    b.sym(-24, 0, -17.6, -21, 0.9, -16.6, 'grass').sym(21, 0, -17.6, 24, 0.9, -16.6, 'grass');
    b.sym(-11, 0, -18, -10, 1.1, -17, 'plastic').sym(10, 0, -18, 11, 1.1, -17, 'plastic');
    return {
      name: 'Station', size: [W, D], ground: 'concreteDark', sky: sky([0.2, 0.25, 0.45], [0.88, 0.62, 0.5], [-0.4, 0.6, 0.5], [1, 0.85, 0.7], 0.008), b: b,
      spawns: teamSpawns([[0, 0, -19], [-8, 0, -19], [8, 0, -19], [-20, 0, -20], [20, 0, -20], [-4, 1.1, -9]],
        [[-24, 0, 0, -PI / 2], [8, 1.1, -12, PI], [-27.5, 4.2, 0, 0], [-10, 0, -20, PI], [-28, 1.1, -8, -PI / 2]]),
      pickups: symPickups([[0, 0, 0, 'hp'], [-27.5, 4.2, -3, 'ammo'], [-10, 1.1, -8, 'hp'], [24, 0, -19, 'ammo']]),
      obj: objs([0, 0, -20.5], [-26, 0, -19.5], [0, 0, 0])
    };
  };

  // Mesa: big desert canyon (showdown-sized). Walled fort with a keep in the middle, climbable mesas, watchtowers at the camps.
  DEFS.mesa = function () {
    var W = 96, D = 96, b = B(W, D, 9, 'sand');
    // fort walls with a gate on every side, keep in the middle
    b.quad(1.8, 0, 7.3, 8.7, 3.5, 8.7, 'brick').quad(7.3, 0, 1.8, 8.7, 3.5, 7.3, 'brick');
    b.box(-3, 0, -3, 3, 2.4, 3, 'brick');
    b.stairs(b.sym, 0, -3, 0, 1, 2.4, 2.4, 'brick').stairs(b.sym, -3, 0, 1, 0, 2.4, 2.4, 'brick');
    b.quad(2.2, 2.4, 2.2, 3, 3.4, 3, 'brick');
    b.sym(4, 0, -6.5, 5.5, 1, -5, 'wood').sym(-6, 0, 3.5, -4.8, 1.2, 4.7, 'wood');
    // mesas: rock plateaus with steps cut into them, boulders on top
    b.quad(22, 0, 22, 34, 4.5, 34, 'sand');
    b.stairs(b.quad, 22, 28, 1, 0, 4.5, 2.4, 'brick');
    b.quad(29, 4.5, 24, 30.5, 5.7, 25.5, 'sand').quad(24, 4.5, 30, 25.2, 5.5, 31.2, 'sand');
    // ridges along the side walls
    b.sym(-48, 0, -10, -41, 6, 10, 'sand').sym(-41, 0, -6, -38.5, 2.2, 4, 'sand');
    // team camps: watchtower, tents, fence
    b.sym(8, 3.2, -42, 13, 3.5, -37, 'wood');
    b.sym(8, 0, -42, 8.4, 3.2, -41.6, 'metal').sym(12.6, 0, -42, 13, 3.2, -41.6, 'metal');
    b.sym(8, 0, -37.4, 8.4, 3.2, -37, 'metal').sym(12.6, 0, -37.4, 13, 3.2, -37, 'metal');
    b.stairs(b.sym, 13, -39.5, -1, 0, 3.5, 1.6, 'wood');
    b.sym(8, 3.5, -37.2, 13, 4.5, -37, 'wood').sym(8, 3.5, -42, 8.2, 4.5, -37.2, 'wood');
    b.sym(-26, 0, -44, -21, 2.4, -40, 'teamRed').sym(-34, 0, -44, -29, 2.4, -40, 'teamBlue');
    for (var x = -14; x <= -4; x += 5) b.sym(x, 0, -36, x + 3, 1.1, -35.5, 'wood');
    // scattered cover: boulders (breakable sand), cacti, ruins
    [[14, 14], [10, 26], [30, 10], [38, 26], [18, 38], [40, 40], [4, 18], [26, 44 - 4]].forEach(function (p, i) {
      b.quad(p[0], 0, p[1], p[0] + 1.6, 1.2 + (i % 3) * 0.3, p[1] + 1.4, 'sand');
    });
    [[16, 6], [36, 16], [6, 32], [44, 34], [28, 18]].forEach(function (p) { b.quad(p[0], 0, p[1], p[0] + 0.5, 2.4, p[1] + 0.5, 'grass'); });
    b.sym(-22, 0, -16, -16, 2.2, -15, 'brick').sym(-22, 0, -16, -21, 1.4, -11, 'brick');
    b.sym(14, 0, -24, 15, 1.4, -18, 'brick').sym(36, 0, -6, 41, 1.4, -5, 'brick');
    b.sym(-12, 0, -22, -10, 2, -20, 'wood').sym(-36, 0, -24, -34, 1.6, -22, 'wood');
    b.sym(2, 0, -27, 5, 1.3, -25.5, 'wood').sym(-3.5, 0, -33, -1, 1.1, -32, 'sand').sym(-28, 0, -14, -26, 1.2, -12.5, 'sand');
    [[11, 19], [34, 1], [19, 31 - 13]].forEach(function (p) { b.quad(p[0], 0, p[1], p[0] + 1.4, 1.3, p[1] + 1.6, 'sand'); });
    return {
      name: 'Mesa', size: [W, D], ground: 'sand', sky: sky([0.3, 0.5, 0.85], [0.98, 0.85, 0.65], [0.35, 0.8, -0.3], [1.05, 0.95, 0.8], 0.004), b: b,
      spawns: teamSpawns([[0, 0, -44], [-5, 0, -44], [5, 0, -44], [-17, 0, -44], [18, 0, -44], [10.5, 3.5, -39.5]],
        [[-36, 0, 0, -PI / 2], [-28, 4.5, -28, PI], [-1.8, 2.4, -1.8, PI], [0, 0, -12, PI], [-20, 0, -8, -PI / 2], [-40, 0, -30, -PI / 2], [-6, 0, -28, PI], [36, 0, 20, PI / 2]]),
      pickups: symPickups([[0, 2.4, 0.8, 'hp'], [-28, 4.5, -32, 'ammo'], [-30, 0, 0, 'hp'], [20, 0, -40, 'ammo'], [-12, 0, -12, 'hp'], [38, 0, -38, 'ammo']]),
      obj: objs([0, 0, -40.5], [-12, 0, -43], [0, 2.4, 0.5], true)
    };
  };

  // Skyline: rooftops at dusk. Team buildings with roof bridges to a central rooftop, cars and barriers in the streets.
  DEFS.skyline = function () {
    var W = 56, D = 56, b = B(W, D, 10, 'concreteDark');
    // central rooftop (4 m) with stairs from the street on two sides
    b.box(-5, 0, -5, 5, 4, 5, 'brick');
    b.stairs(b.sym, -5, -2, 1, 0, 4, 2.5, 'concrete');
    b.quad(2.6, 4, 2.6, 3.8, 5, 3.6, 'metal').sym(-4.5, 4, 2.5, -3, 5.4, 4.5, 'wood');
    // team buildings, stairs up, bridge across to the central rooftop
    b.sym(-14, 0, -22, -4, 4, -15, 'brick');
    b.stairs(b.sym, -9, -15, 0, -1, 4, 2.5, 'concrete');
    b.sym(-6, 3.8, -15, -4, 4, -5, 'metal');
    b.sym(-13.5, 4, -21.5, -11.5, 5, -19.5, 'metal').sym(-8, 4, -21.8, -5, 5.2, -21.2, 'plastic');
    // tall corner blocks with billboards (not walkable)
    b.quad(18, 0, 18, 28, 9, 28, 'concreteDark');
    b.sym(18, 9, 22, 18.3, 12, 27, 'teamBlue');
    // low side rooftops
    b.sym(-28, 0, -10, -19, 2.4, 0, 'tiles');
    b.stairs(b.sym, -19, -8, -1, 0, 2.4, 2, 'concrete');
    b.sym(-27, 2.4, -2, -25.5, 3.6, -0.5, 'wood').sym(-24, 2.4, -9.5, -22, 3.2, -8.5, 'metal');
    // street: parked cars, dumpsters, barriers, newsstands
    b.sym(8, 0, -6, 10, 1.4, -2, 'teamRed').sym(-14, 0, 3, -10, 1.4, 5, 'teamYellow').sym(14, 0, -13, 18, 1.4, -11, 'teamGreen');
    b.sym(-17, 0, -14, -15, 1.5, -12.6, 'metal').sym(1, 0, -12, 3, 1.5, -11, 'metal');
    b.sym(-2, 0, -9, 1.5, 1.1, -8.5, 'plastic').sym(10, 0, -19, 13, 1.1, -18.5, 'plastic').sym(-26, 0, 5, -23, 1.1, 5.5, 'plastic');
    b.sym(20, 0, -6, 21.4, 2, -4.6, 'wood').sym(-3, 0, -26, -1.5, 1.2, -24.5, 'wood');
    return {
      name: 'Skyline', size: [W, D], ground: 'concrete', sky: sky([0.18, 0.16, 0.4], [1, 0.55, 0.4], [-0.6, 0.25, 0.5], [1.1, 0.7, 0.5], 0.009), b: b,
      spawns: teamSpawns([[0, 0, -25], [-5, 0, -25], [5, 0, -25], [-16, 0, -25], [14, 0, -25], [-9, 4, -17.5]],
        [[-1.5, 4, -3.5, PI], [-23, 2.4, -5, -PI / 2], [-12, 0, 0, -PI / 2], [12, 0, -10, PI / 2], [-24, 0, 10, 0], [0, 0, -12, PI]]),
      pickups: symPickups([[0, 4, 1, 'hp'], [-23, 2.4, -3, 'ammo'], [-12, 0, -8, 'hp'], [16, 0, -16, 'ammo']]),
      obj: objs([0, 0, -24.5], [10, 0, -24.5], [0, 4, 0])
    };
  };

  // Foundry: steel works. Catwalk ring above the floor, a furnace platform in the middle, conveyors, tanks and pallets.
  DEFS.foundry = function () {
    var W = 64, D = 48, b = B(W, D, 9, 'metalRust');
    // furnace platform: jump up or take the steps; posts hold the hood and chimney
    b.box(-4, 0, -4, 4, 1.1, 4, 'grid');
    b.stairs(b.sym, 0, -4, 0, 1, 1.1, 3, 'metal').stairs(b.sym, -4, 0, 1, 0, 1.1, 3, 'metal');
    b.quad(2.6, 1.1, 2.6, 3.6, 5, 3.6, 'metalRust');
    b.box(-4, 5, -4, 4, 5.6, 4, 'metal').box(-1.4, 5.6, -1.4, 1.4, 14, 1.4, 'metalRust');
    b.box(-1, 1.1, -1, 1, 1.9, 1, 'hazard');
    // catwalk ring (3.6 m) with two stairs per long side
    b.sym(-22, 3.4, -13, 22, 3.6, -11, 'grid').sym(20, 3.4, -11, 22, 3.6, 11, 'grid');
    b.stairs(b.sym, -14, -13, 0, 1, 3.6, 2, 'metal').stairs(b.sym, 14, -13, 0, 1, 3.6, 2, 'metal');
    [-8, 0, 8].forEach(function (x) { b.sym(x - 0.2, 0, -10.6, x + 0.2, 3.4, -10.2, 'metal'); });
    b.sym(19.4, 0, -5.2, 19.8, 3.4, -4.8, 'metal').sym(19.4, 0, 4.8, 19.8, 3.4, 5.2, 'metal');
    b.sym(-6, 3.6, -13, -2, 4.6, -12.6, 'plastic');
    // conveyors with crates on them
    b.sym(-18, 0, -7, -6, 1, -5, 'metal').sym(-18, 1, -7, -6, 1.1, -5, 'hazard');
    b.sym(-14, 1.1, -6.6, -12.8, 2.1, -5.4, 'wood').sym(-9, 1.1, -6.6, -7.8, 2.1, -5.4, 'wood');
    // tanks along the side walls, barrels and pallets
    b.quad(25, 0, 3, 30, 5, 8, 'metal');
    b.sym(25, 0, -18, 30, 3, -15, 'metalRust');
    b.sym(-11, 0, -18, -10.2, 1.2, -17.2, 'plastic').sym(-9.8, 0, -18, -9, 1.2, -17.2, 'plastic').sym(16, 0, -2, 16.8, 1.2, -1.2, 'plastic');
    b.sym(5, 0, -17, 7, 0.9, -15.5, 'wood').sym(5.2, 0.9, -16.8, 6.8, 1.8, -15.7, 'wood');
    b.sym(-24, 0, 12, -22, 1.4, 14, 'wood').sym(8, 0, -3, 9, 1.4, 1, 'brick');
    b.sym(-28, 0, -12, -25, 1.2, -11, 'sand').sym(-7, 0, 10, -3, 1.2, 11, 'sand');
    return {
      name: 'Foundry', size: [W, D], ground: 'concrete', sky: sky([0.35, 0.4, 0.5], [0.95, 0.78, 0.6], [0.4, 0.7, -0.45], [1.05, 0.88, 0.72], 0.01), b: b,
      spawns: teamSpawns([[0, 0, -20.5], [-6, 0, -20.5], [6, 0, -20.5], [-12, 0, -21.5], [12, 0, -21.5], [-21, 3.6, -8]],
        [[0, 3.6, -12, PI], [-28, 0, 0, -PI / 2], [-10, 0, -10, PI], [10, 0, 0, PI / 2], [-21, 3.6, 6, -PI / 2], [-18, 0, 9, 0], [6, 0, -20, PI]]),
      pickups: symPickups([[0, 1.1, -2, 'hp'], [-12, 3.6, -12, 'ammo'], [-27.5, 0, 0, 'hp'], [-21, 3.6, 0, 'ammo']]),
      obj: objs([0, 0, -22.5], [-23.5, 0, -21], [0, 1.1, -2.5])
    };
  };

  // ---------- navigation ----------
  var CELL = 0.5, RAD = 0.4, HEIGHT = 1.8, STEP = 0.45, JUMP = 1.15, DROP = 6;

  function buildNav(m) {
    var bx = m.boxes, W = m.size[0], D = m.size[1];
    var w = Math.round(W / CELL), h = Math.round(D / CELL), ox = -W / 2, oz = -D / 2;
    var nx = [], ny = [], nz = [], ncell = [], start = new Int32Array(w * h + 1);
    var i, j, k, n;
    function blocked(x, y, z) { // agent cylinder (as square) at feet height y
      for (var q = 0; q < bx.length; q++) {
        var b = bx[q];
        if (b[4] > y + STEP && b[1] < y + HEIGHT && b[0] < x + RAD && b[3] > x - RAD && b[2] < z + RAD && b[5] > z - RAD) return true;
      }
      return false;
    }
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) {
      var ci = j * w + i, cx = ox + (i + 0.5) * CELL, cz = oz + (j + 0.5) * CELL, c = [0];
      start[ci] = nx.length;
      for (k = 0; k < bx.length; k++) {
        var b = bx[k];
        if (b[0] <= cx && b[3] >= cx && b[2] <= cz && b[5] >= cz && b[3] - b[0] >= 0.45 && b[5] - b[2] >= 0.45 && c.indexOf(b[4]) < 0) c.push(b[4]);
      }
      c.sort(function (a, b) { return a - b; });
      for (k = 0; k < c.length; k++) if (!blocked(cx, c[k], cz)) { nx.push(cx); ny.push(c[k]); nz.push(cz); ncell.push(ci); }
    }
    start[w * h] = nx.length;
    var N = nx.length;
    // links (CSR): to, cost, kind 0 walk 1 jump 2 drop
    var lt = [], lc = [], lk = [], ls = new Int32Array(N + 1);
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    function near(ci, y) { // node in cell ci within STEP of y
      for (var q = start[ci]; q < start[ci + 1]; q++) if (Math.abs(ny[q] - y) <= STEP) return q;
      return -1;
    }
    for (n = 0; n < N; n++) {
      ls[n] = lt.length;
      var c0 = ncell[n], i0 = c0 % w, j0 = (c0 / w) | 0, y0 = ny[n];
      for (k = 0; k < 8; k++) {
        var i1 = i0 + dirs[k][0], j1 = j0 + dirs[k][1];
        if (i1 < 0 || j1 < 0 || i1 >= w || j1 >= h) continue;
        var diag = k >= 4, c1 = j1 * w + i1, d = diag ? CELL * 1.4142 : CELL;
        if (diag && (near(j0 * w + i1, y0) < 0 || near(j1 * w + i0, y0) < 0)) continue;
        for (var q = start[c1]; q < start[c1 + 1]; q++) {
          var dy = ny[q] - y0, kind = -1;
          if (Math.abs(dy) <= STEP) kind = 0;
          else if (diag) continue;
          else if (dy > 0 && dy <= JUMP && !blocked(nx[n], ny[q], nz[n])) kind = 1; // headroom to jump
          else if (dy < 0 && dy >= -DROP && near(c0, ny[q]) < 0) kind = 2;
          if (kind < 0) continue;
          lt.push(q); lc.push(d + (kind === 1 ? 1.5 : kind === 2 ? 0.5 + -dy * 0.2 : Math.max(dy, 0))); lk.push(kind);
        }
      }
    }
    ls[N] = lt.length;
    var nav = {
      cell: CELL, w: w, h: h, ox: ox, oz: oz, count: N,
      nodes: new Float32Array(N * 3), nodeCell: Int32Array.from(ncell), cellStart: start,
      linkStart: ls, linkTo: Int32Array.from(lt), linkCost: Float32Array.from(lc), linkKind: Uint8Array.from(lk),
      walk: new Uint8Array(w * h), y: new Float32Array(w * h), reach: new Uint8Array(N),
      agent: { radius: RAD, height: HEIGHT, step: STEP, jump: JUMP }
    };
    for (n = 0; n < N; n++) { nav.nodes[n * 3] = nx[n]; nav.nodes[n * 3 + 1] = ny[n]; nav.nodes[n * 3 + 2] = nz[n]; }
    nav.cellOf = function (x, z) {
      var a = Math.floor((x - ox) / CELL), c = Math.floor((z - oz) / CELL);
      return a < 0 || c < 0 || a >= w || c >= h ? -1 : c * w + a;
    };
    nav.pos = function (n) { return [nav.nodes[n * 3], nav.nodes[n * 3 + 1], nav.nodes[n * 3 + 2]]; };
    // nearest node to point p=[x,y,z] (prefers same level, searches outward up to 8m)
    nav.nearest = function (p, onlyReach) {
      var a0 = Math.floor((p[0] - ox) / CELL), c0 = Math.floor((p[2] - oz) / CELL), best = -1, bd = 1e9;
      for (var r = 0; r <= 16 && best < 0; r++) {
        for (var cj = c0 - r; cj <= c0 + r; cj++) for (var ai = a0 - r; ai <= a0 + r; ai++) {
          if (Math.max(Math.abs(cj - c0), Math.abs(ai - a0)) !== r || ai < 0 || cj < 0 || ai >= w || cj >= h) continue;
          var ci = cj * w + ai;
          for (var q = start[ci]; q < start[ci + 1]; q++) {
            if (onlyReach !== false && !nav.reach[q]) continue;
            var dy = ny[q] - p[1], dd = (nx[q] - p[0]) * (nx[q] - p[0]) + (nz[q] - p[2]) * (nz[q] - p[2]) + (dy > 0.6 ? dy * dy * 4 : dy * dy);
            if (dd < bd) { bd = dd; best = q; }
          }
        }
      }
      return best;
    };
    // can walk in a straight line from node a to node b without jumps/drops
    function straight(a, b) {
      var x0 = nx[a], z0 = nz[a], x1 = nx[b], z1 = nz[b], y = ny[a];
      var lo = Math.min(ny[a], ny[b]) - STEP, hi = Math.max(ny[a], ny[b]) + STEP; // no shortcuts over a hump (e.g. up and down a keep)
      var L = Math.hypot(x1 - x0, z1 - z0), s = Math.ceil(L / (CELL * 0.35));
      for (var t = 1; t <= s; t++) {
        var f = t / s, px = x0 + (x1 - x0) * f, pz = z0 + (z1 - z0) * f, best = -1;
        // sample the 4 cells around the point to keep the agent radius clear
        for (var e = 0; e < 4; e++) {
          var ci = nav.cellOf(px + (e & 1 ? 0.2 : -0.2), pz + (e & 2 ? 0.2 : -0.2));
          if (ci < 0) return false;
          var q = near(ci, y);
          if (q < 0) return false;
          if (e === 0) best = q;
        }
        y = ny[best];
        if (y < lo || y > hi) return false;
      }
      return Math.abs(y - ny[b]) <= STEP;
    }
    // A* path between world points. returns [[x,y,z,kind],...] (kind of the move INTO that point: 0 walk,1 jump,2 drop) or null
    nav.path = function (from, to) {
      var s = nav.nearest(from), g = nav.nearest(to);
      if (s < 0 || g < 0) return null;
      var gs = new Float32Array(N).fill(1e30), came = new Int32Array(N).fill(-1), ck = new Uint8Array(N), closed = new Uint8Array(N);
      var heap = [], hf = [];
      function push(n, f) {
        heap.push(n); hf.push(f); var i = heap.length - 1;
        while (i > 0) { var p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; swap(i, p); i = p; }
      }
      function swap(a, b) { var t = heap[a]; heap[a] = heap[b]; heap[b] = t; t = hf[a]; hf[a] = hf[b]; hf[b] = t; }
      function pop() {
        var top = heap[0], ln = heap.pop(), lf = hf.pop();
        if (heap.length) {
          heap[0] = ln; hf[0] = lf; var i = 0;
          for (;;) { var l = i * 2 + 1, r = l + 1, m = i; if (l < heap.length && hf[l] < hf[m]) m = l; if (r < heap.length && hf[r] < hf[m]) m = r; if (m === i) break; swap(i, m); i = m; }
        }
        return top;
      }
      function H(n) { var dx = Math.abs(nx[n] - nx[g]), dz = Math.abs(nz[n] - nz[g]); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz) + Math.abs(ny[n] - ny[g]) * 0.5; }
      gs[s] = 0; push(s, H(s));
      while (heap.length) {
        var u = pop();
        if (u === g) break;
        if (closed[u]) continue;
        closed[u] = 1;
        for (var l = ls[u]; l < ls[u + 1]; l++) {
          var v = nav.linkTo[l], ng = gs[u] + nav.linkCost[l];
          if (ng < gs[v]) { gs[v] = ng; came[v] = u; ck[v] = nav.linkKind[l]; push(v, ng + H(v)); }
        }
      }
      if (s !== g && came[g] < 0) return null;
      var raw = [g];
      while (raw[raw.length - 1] !== s) raw.push(came[raw[raw.length - 1]]);
      raw.reverse();
      // string pulling over walk-only stretches
      var out = [[nx[s], ny[s], nz[s], 0]], a = 0;
      while (a < raw.length - 1) {
        var bI = a + 1;
        if (!ck[raw[bI]]) {
          for (var c = raw.length - 1; c > a + 1; c--) {
            var ok = true;
            for (var q = a + 1; q <= c; q++) if (ck[raw[q]]) { ok = false; break; }
            if (ok && straight(raw[a], raw[c])) { bI = c; break; }
          }
        }
        var nb = raw[bI];
        out.push([nx[nb], ny[nb], nz[nb], ck[nb]]);
        a = bI;
      }
      return out;
    };
    nav.random = function (rng) {
      rng = rng || Math.random;
      var list = nav.reachList;
      return nav.pos(list[Math.floor(rng() * list.length) % list.length]);
    };
    return nav;
  }

  function finishNav(m) {
    var nav = buildNav(m), N = nav.count, i, n;
    // reachability: forward flood from team a spawn, then keep nodes that can also return (strongly connected)
    var s0 = nav.nearest(m.spawns.a[0], false), fw = flood(nav, s0, false), bw = flood(nav, s0, true);
    nav.reachList = [];
    for (n = 0; n < N; n++) if (fw[n] && bw[n]) { nav.reach[n] = 1; nav.reachList.push(n); }
    // flat grid for simple consumers: lowest reachable node per cell
    for (i = 0; i < nav.w * nav.h; i++) {
      for (n = nav.cellStart[i]; n < nav.cellStart[i + 1]; n++) if (nav.reach[n]) { nav.walk[i] = 1; nav.y[i] = nav.nodes[n * 3 + 1]; break; }
    }
    // cover: reachable nodes with a wall at least 1m tall right next to them
    var cover = [], D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    nav.reachList.forEach(function (n) {
      var x = nav.nodes[n * 3], y = nav.nodes[n * 3 + 1], z = nav.nodes[n * 3 + 2];
      for (var k = 0; k < 4; k++) {
        var px = x + D4[k][0] * 0.8, pz = z + D4[k][1] * 0.8;
        for (var q = 4; q < m.boxes.length; q++) {
          var b = m.boxes[q];
          if (b[0] < px && b[3] > px && b[2] < pz && b[5] > pz && b[1] <= y + 0.5 && b[4] >= y + 1.0) {
            for (var c = 0; c < cover.length; c++) if (Math.hypot(cover[c].x - x, cover[c].z - z) < 3 && Math.abs(cover[c].y - y) < 1) return;
            cover.push({ x: x, y: y, z: z, nx: -D4[k][0], nz: -D4[k][1], node: n, tall: b[4] >= y + 1.8 });
            return;
          }
        }
      }
    });
    // patrol: farthest-point sampling over reachable nodes, every ~9m
    var patrol = [], dist = new Float32Array(N).fill(1e9), cur = nav.nearest([0, 0, 0]);
    while (cur >= 0 && patrol.length < 24) {
      var p = nav.pos(cur);
      patrol.push({ x: p[0], y: p[1], z: p[2], node: cur });
      var far = -1, fd = 9 * 9;
      nav.reachList.forEach(function (n) {
        var d = Math.pow(nav.nodes[n * 3] - p[0], 2) + Math.pow(nav.nodes[n * 3 + 2] - p[2], 2) + Math.pow((nav.nodes[n * 3 + 1] - p[1]) * 3, 2);
        if (d < dist[n]) dist[n] = d;
        if (dist[n] > fd) { fd = dist[n]; far = n; }
      });
      cur = far;
    }
    m.cover = cover; m.patrol = patrol;
    nav.cover = cover.map(function (c) { return c.node; });
    nav.coverNormal = new Float32Array(cover.length * 2);
    cover.forEach(function (c, i) { nav.coverNormal[i * 2] = c.nx; nav.coverNormal[i * 2 + 1] = c.nz; });
    return nav;
  }

  function flood(nav, s, reverse) {
    var N = nav.count, seen = new Uint8Array(N), st = [s], u, l, rev;
    if (s < 0) return seen;
    if (reverse) { // build reverse adjacency
      rev = []; for (u = 0; u < N; u++) rev.push([]);
      for (u = 0; u < N; u++) for (l = nav.linkStart[u]; l < nav.linkStart[u + 1]; l++) rev[nav.linkTo[l]].push(u);
    }
    seen[s] = 1;
    while (st.length) {
      u = st.pop();
      var nb = reverse ? rev[u] : Array.prototype.slice.call(nav.linkTo, nav.linkStart[u], nav.linkStart[u + 1]);
      for (var i = 0; i < nb.length; i++) if (!seen[nb[i]]) { seen[nb[i]] = 1; st.push(nb[i]); }
    }
    return seen;
  }

  // ray vs map boxes: origin o, direction d (any length), max distance maxT. returns {t, box, n:[nx,ny,nz]} or null
  function ray(m, o, d, maxT) {
    var L = Math.hypot(d[0], d[1], d[2]) || 1, dx = d[0] / L, dy = d[1] / L, dz = d[2] / L, best = maxT == null ? 1e9 : maxT, hit = null;
    var inv = [1 / dx, 1 / dy, 1 / dz], dd = [dx, dy, dz];
    if (dy < 0 && o[1] > 0) { var tg = -o[1] / dy; if (tg < best) { best = tg; hit = { t: tg, box: -1, n: [0, 1, 0] }; } }
    for (var q = 0; q < m.boxes.length; q++) {
      var b = m.boxes[q], t0 = 0, t1 = best, ax = -1;
      for (var a = 0; a < 3; a++) {
        var lo = (b[a] - o[a]) * inv[a], hi = (b[a + 3] - o[a]) * inv[a];
        if (lo > hi) { var t = lo; lo = hi; hi = t; }
        if (lo !== lo) { if (o[a] < b[a] || o[a] > b[a + 3]) { t0 = 1; t1 = 0; } continue; }
        if (lo > t0) { t0 = lo; ax = a; }
        if (hi < t1) t1 = hi;
        if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < best && ax >= 0) {
        best = t0; var nn = [0, 0, 0]; nn[ax] = dd[ax] > 0 ? -1 : 1;
        hit = { t: t0, box: q, n: nn };
      }
    }
    return hit;
  }

  var cache = {};
  function get(id) {
    if (cache[id]) return cache[id];
    var d = DEFS[id]();
    var m = { id: id, name: d.name, size: d.size, ground: d.ground, sky: d.sky, boxes: d.b.boxes, spawns: d.spawns, pickups: d.pickups, obj: d.obj };
    m.nav = finishNav(m);
    return (cache[id] = m);
  }

  var API = {
    ids: ['plaza', 'docks', 'temple', 'range', 'station', 'mesa', 'skyline', 'foundry'],
    names: { plaza: 'Plaza', docks: 'Docks', temple: 'Temple', range: 'Range', station: 'Station', mesa: 'Mesa', skyline: 'Skyline', foundry: 'Foundry' },
    get: get,
    nav: function (m) { return (typeof m === 'string' ? get(m) : m).nav; },
    ray: ray,
    // true if segment a->b is not blocked by map boxes
    los: function (m, a, b) {
      var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]);
      return !ray(m, a, d, L);
    }
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; }
  return API;
})();
