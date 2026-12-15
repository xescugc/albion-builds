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
