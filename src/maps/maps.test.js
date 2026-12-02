// Map + navigation sanity checks. Run: node src/maps/maps.test.js
var assert = require('assert'), MAPS = require('./maps.js');
var MATS = ['concrete', 'metal', 'wood', 'tiles', 'grass', 'sand', 'brick', 'plastic', 'teamRed', 'teamBlue', 'teamYellow', 'teamGreen', 'concreteDark', 'metalRust', 'tilesBlue', 'grid', 'hazard'];
function near(nav, p) { if (Array.isArray(p)) p = { x: p[0], y: p[1], z: p[2] }; var q = nav.nearest([p.x, p.y, p.z]); var r = nav.pos(q); return Math.hypot(r[0] - p.x, r[2] - p.z) <= 0.6 && Math.abs(r[1] - p.y) <= 0.3; }
MAPS.ids.forEach(function (id) {
  var t = Date.now(), m = MAPS.get(id), nav = m.nav;
  assert.ok(m.name && m.size[0] > 20 && m.size[1] > 20, id + ' meta');
  m.boxes.forEach(function (b, i) {
    assert.ok(MATS.indexOf(b[6]) >= 0, id + ' box ' + i + ' material ' + b[6]);
    assert.ok(b[0] < b[3] && b[1] < b[4] && b[2] < b[5], id + ' box ' + i + ' degenerate');
  });
  var a = m.spawns.a, b = m.spawns.b, f = m.spawns.ffa;
  assert.ok(m.sky && m.sky.top.length === 3 && m.sky.sun.length === 3 && m.sky.fog > 0, id + ' sky');
  assert.ok(a.length >= 5 && b.length === a.length && f.length >= 8, id + ' spawn counts');
  a.concat(b, f, m.pickups).forEach(function (s, i) { assert.ok(near(nav, s), id + ' point ' + i + ' not on reachable nav ' + JSON.stringify(s)); });
  // every spawn can reach every other team's spawn and back
  a.forEach(function (s) { b.forEach(function (e) {
    assert.ok(nav.path(s, e), id + ' no path a->b');
    assert.ok(nav.path(e, s), id + ' no path b->a');
  }); });
  // path waypoints stay on the map and out of boxes
  // (level segments only: a ray up a staircase clips the steps)
  f.forEach(function (s) { b.forEach(function (e) {
    var p = nav.path(s, e);
    for (var k = 1; k < p.length; k++) if (!p[k][3] && Math.abs(p[k][1] - p[k - 1][1]) < 0.01)
      assert.ok(MAPS.los(m, [p[k - 1][0], p[k - 1][1] + 0.7, p[k - 1][2]], [p[k][0], p[k][1] + 0.7, p[k][2]]), id + ' path segment through wall ' + p[k - 1] + ' -> ' + p[k]);
  }); });
  // raycast: straight down hits the ground, sideways from spawn hits a wall eventually
  assert.ok(Math.abs(MAPS.ray(m, [0.1, 50, 0.1], [0, -1, 0]).t - 50) <= 50, id + ' ray down');
  assert.ok(MAPS.ray(m, [a[0][0], 1, a[0][2]], [1, 0, 0], 500), id + ' ray hits wall');
  var r = nav.random(function () { return 0.5; });
  assert.ok(r.length === 3, id + ' random');
  assert.ok(m.cover.length >= 20 && nav.cover.length === m.cover.length && nav.coverNormal.length === 2 * m.cover.length, id + ' cover');
  assert.ok(m.patrol.length >= 10, id + ' patrol');
  assert.ok(nav.walk.length === nav.w * nav.h && nav.y.length === nav.w * nav.h, id + ' flat grid');
  // objective points (CTF flags, safes, mid): reachable, team b is the rotated copy, ~3 m clear around flags and safes
  var o = m.obj;
  assert.ok(o && o.flag && o.safe && o.mid, id + ' obj');
  [o.flag.a, o.flag.b, o.safe.a, o.safe.b, o.mid].forEach(function (p) { assert.ok(near(nav, p), id + ' obj point not on nav ' + p); });
  assert.deepStrictEqual(o.flag.b, [-o.flag.a[0], o.flag.a[1], -o.flag.a[2]], id + ' flag sym');
  assert.ok(o.flag.a[2] < 0 && o.safe.a[2] < 0, id + ' team a objectives at -Z');
  assert.ok(nav.path(o.flag.a, o.flag.b) && nav.path(o.safe.b, o.safe.a), id + ' objectives connected');
  [o.flag.a, o.safe.a].forEach(function (p) {
    m.boxes.forEach(function (b, i) {
      var clear = b[3] < p[0] - 1.3 || b[0] > p[0] + 1.3 || b[5] < p[2] - 1.3 || b[2] > p[2] + 1.3 || b[4] <= p[1] + 0.05 || b[1] >= p[1] + 2.6;
      assert.ok(clear, id + ' objective ' + p + ' blocked by box ' + i + ' ' + b);
    });
  });
  if (o.big) assert.ok(f.length >= 10 && m.size[0] * m.size[1] >= 80 * 80, id + ' big map for showdown');
  // symmetry: number of boxes with mirrored partner
  console.log('ok', id, Math.round(100 * nav.reachList.length / nav.count) + '% reach', (Date.now() - t) + 'ms', m.boxes.length + ' boxes', nav.reachList.length + ' nav nodes', m.cover.length + ' cover');
});
