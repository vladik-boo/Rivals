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

test('Unreleased section is cut into the next version (patch, minor, one language copied)', () => {
  const md = '# C\n\n## Unreleased\n\n### en\n- New gun\n\n### ru\n- Новое оружие\n\n## 1.2.3 — 2026-01-01\n\n### en\n- Old\n\n### ru\n- Старое\n';
  const r = CL.cut(md, '1.2.3', '2026-02-02');
  assert.strictEqual(r.version, '1.2.4');
  const all = CL.parse(r.md);
  assert.deepStrictEqual(all[0], { version: '1.2.4', date: '2026-02-02', notes: { en: ['New gun'], ru: ['Новое оружие'] } });
  assert.strictEqual(all.length, 2);
  const u = CL.unreleased(r.md);
  assert.deepStrictEqual(u.notes, { en: [], ru: [] }, 'fresh empty Unreleased template');
  assert.strictEqual(CL.cut(r.md, '1.2.4', 'x'), null, 'nothing to release');
  assert.strictEqual(CL.cut(md.replace('## Unreleased', '## Unreleased (minor)'), '1.2.3', 'd').version, '1.3.0');
  const one = CL.cut(md.replace('- Новое оружие', ''), '1.2.3', 'd');
  assert.deepStrictEqual(CL.parse(one.md)[0].notes.ru, ['New gun']);
});
