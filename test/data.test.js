const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Builds = require('../src/builds');

const file = path.join(__dirname, '..', 'data', 'builds.json');

test('data/builds.json is valid JSON and passes validation', () => {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(Builds.validate(data), []);
});

test('every build in data/builds.json resolves to a known tree', () => {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const unknown = Builds.flatten(data)
    .filter((r) => r.tree === '?')
    .map((r) => r.compId + ': ' + r.role);
  // PASILLO / ARBOL are allowed to stay unknown until the user explains them.
  const allowed = unknown.filter((s) => !/pasillo|arbol/i.test(s));
  assert.deepEqual(allowed, [], 'add these roles to src/aliases.js');
});

test('every item in data/builds.json maps to a game item id (for its icon)', () => {
  const Items = require('../src/items');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const misses = new Set();
  data.comps.forEach((c) => c.builds.forEach((b) => {
    // Items the sheet leaves unnamed or that are still unidentified are allowed (shown without icon).
    const ok = (s) => Items.id(s) || /\b(unidentified|unspecified)\)/i.test(s);
    Builds.ITEM_FIELDS.forEach((f) => { if (b[f] && !ok(b[f])) misses.add(b[f]); });
    (b.swaps || []).forEach((s) => { if (!ok(s)) misses.add(s); });
  }));
  assert.deepEqual([...misses], []);
});

test('every ability id in data/builds.json is a known game ability', () => {
  const Spells = require('../src/spells');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const unknown = [];
  data.comps.forEach((c) => c.builds.forEach((b) => Object.values(b.abilities || {}).concat(Object.values(b.suggest || {}))
    .forEach((slot) => Object.values(slot).forEach((id) => { if (!Spells.en(id)) unknown.push(c.id + ': ' + id); }))));
  assert.deepEqual(unknown, []);
});

test('every weapon in data/builds.json has a known E ability', () => {
  const Spells = require('../src/spells');
  const Items = require('../src/items');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const missing = [];
  data.comps.forEach((c) => c.builds.forEach((b) => {
    const id = Items.id(b.weapon);
    if (id && !Spells.weaponE(id)) missing.push(c.id + ': ' + b.weapon);
  }));
  assert.deepEqual(missing, []);
});
