const test = require('node:test');
const assert = require('node:assert/strict');
const Builds = require('../src/builds');
const sample = require('./fixtures/sample.json');

const clone = (o) => JSON.parse(JSON.stringify(o));

test('validate accepts the sample data', () => {
  assert.deepEqual(Builds.validate(sample), []);
});

test('validate accepts an empty comps list', () => {
  assert.deepEqual(Builds.validate({ version: 1, comps: [] }), []);
});

test('validate rejects data without comps', () => {
  assert.deepEqual(Builds.validate({}), ['data.comps must be an array']);
});

test('validate reports duplicate comp ids', () => {
  const d = clone(sample);
  d.comps[1].id = d.comps[0].id;
  assert.ok(Builds.validate(d).some((e) => e.includes('duplicate id "zvz-kite-test"')));
});

test('validate reports bad build fields', () => {
  const d = clone(sample);
  d.comps[0].builds[0].category = 'healz';
  d.comps[0].builds[0].verify = ['hat'];
  delete d.comps[0].builds[1].weapon;
  d.comps[0].builds[2].party = ['1'];
  const errors = Builds.validate(d);
  assert.ok(errors.some((e) => e.startsWith('comps[0].builds[0]: category must be one of')));
  assert.ok(errors.includes('comps[0].builds[0]: verify field "hat" is not an item field'));
  assert.ok(errors.includes('comps[0].builds[1]: needs a weapon or a mount'));
  assert.ok(errors.includes('comps[0].builds[2]: party must be an array of integers'));
});
