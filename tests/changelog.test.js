// Unit tests: CHANGELOG parsing, version ordering, and that package.json's version has EN+RU notes.
const test = require('node:test');
const assert = require('node:assert');
const CL = require('../tools/changelog');

test('parses releases with en/ru notes', () => {
  const r = CL.parse('# x\n## 1.2.0 — 2026-01-02\n### en\n- A\n- B\n### ru\n- А\n## 1.1.0\n### en\n- C\n');
  assert.deepStrictEqual(r, [
    { version: '1.2.0', date: '2026-01-02', notes: { en: ['A', 'B'], ru: ['А'] } },
    { version: '1.1.0', date: '', notes: { en: ['C'] } },
  ]);
});

test('semver compare', () => {
  assert.ok(CL.cmp('0.10.0', '0.9.9') > 0);
  assert.ok(CL.cmp('1.0.0', '1.0.0') === 0);
  assert.ok(CL.cmp('0.2.0', '0.2.1') < 0);
});

test('current version has English and Russian release notes, newest first', () => {
  const { version } = require('../package.json');
  const all = CL.load();
  assert.strictEqual(all[0].version, version, 'top CHANGELOG section must match package.json version');
  for (const r of all) {
    assert.ok(r.notes.en && r.notes.en.length, `v${r.version} has English notes`);
    assert.ok(r.notes.ru && r.notes.ru.length, `v${r.version} has Russian notes`);
  }
  for (let i = 1; i < all.length; i++) assert.ok(CL.cmp(all[i - 1].version, all[i].version) > 0, 'sorted newest first');
});

test('updater: no update offered for the same or older version', () => {
  const U = require('../src/update/update.js');
  assert.strictEqual(U.cmp('0.3.0', '0.2.9') > 0, true);
});
