// Unit test for procedural textures (runs under `node --test`).
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./textures.js');

for (const name of T.names) {
  test('texture ' + name + ' is valid and seamless', () => {
    const S = 64, t = T.gen(name, S);
    assert.equal(t.albedo.length, S * S * 4);
    assert.equal(t.normal.length, S * S * 4);
    let min = 255, max = 0;
    for (let i = 0; i < S * S; i++) { const g = t.albedo[i * 4 + 1]; min = Math.min(min, g); max = Math.max(max, g); assert.ok(t.normal[i * 4 + 2] >= 128, 'normal z must point out'); }
    assert.ok(max > min, 'not flat');
    // seamless: average difference across the wrap edge is close to the difference between neighbouring interior columns
    const d = (x0, x1) => { let s = 0; for (let y = 0; y < S; y++) for (let c = 0; c < 3; c++) s += Math.abs(t.albedo[(y * S + x0) * 4 + c] - t.albedo[(y * S + x1) * 4 + c]); return s / S / 3; };
    let inner = 0; for (let x = 0; x < S - 1; x++) inner = Math.max(inner, d(x, x + 1));
    assert.ok(d(S - 1, 0) <= inner + 1, 'seam at wrap edge');
  });
}

test('deterministic', () => assert.deepEqual(T.gen('wood', 32), T.gen('wood', 32)));

test('every material references an existing texture', () => {
  for (const [k, m] of Object.entries(T.MAT)) { assert.ok(T.names.includes(m.tex), k); assert.equal(m.tint.length, 3); assert.ok(m.scale > 0); }
  assert.ok(T.MAT.teamRed && T.MAT.teamBlue);
});

test('GLSL exports sky and triplanar helpers', () => {
  for (const f of ['vec3 sky(', 'vec4 triTex(', 'vec3 triNrm(']) assert.ok(T.GLSL.includes(f), f);
});
