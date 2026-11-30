// Unit test for the procedural audio synth (runs under `node --test`).
const test = require('node:test');
const assert = require('node:assert/strict');
require('./audio.js');
const A = globalThis.GameAudio;
const SR = 44100;

test('weapon sounds exist', () => {
  for (const w of ['rifle', 'smg', 'shotgun', 'sniper', 'rocket', 'pistol', 'revolver', 'blade']) assert.ok(A.WEAPONS.includes(w), w);
});

for (const name of A.SOUNDS) {
  test('sound ' + name + ' is valid audio', () => {
    const b = A.synth(name, SR);
    let peak = 0, rms = 0;
    for (const x of b) { assert.ok(Number.isFinite(x), 'NaN'); peak = Math.max(peak, Math.abs(x)); rms += x * x; }
    rms = Math.sqrt(rms / b.length);
    assert.ok(b.length > SR * 0.02 && b.length < SR * 3, 'length ' + b.length);
    assert.ok(peak <= 1 && peak > 0.1, 'peak ' + peak);
    assert.ok(rms > 0.005, 'silent');
    assert.ok(Math.abs(b[b.length - 1]) < 1e-3, 'click at end');
  });
}

test('deterministic and rejects unknown names', () => {
  assert.deepEqual(A.synth('rifle', SR), A.synth('rifle', SR));
  assert.throws(() => A.synth('nope'));
});

test('create() is safe without WebAudio (Node, test mode)', () => {
  const a = A.create();
  a.unlock();
  assert.equal(a.play('rifle'), null);
  a.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
});
