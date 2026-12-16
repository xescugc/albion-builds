const test = require('node:test');
const assert = require('node:assert/strict');
const Builds = require('../src/builds');
const Weapons = require('../src/weapons');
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

const rows = Builds.flatten(sample);
const roles = (list) => list.map((r) => r.role);

test('flatten gives one row per build with comp info and English name/tree', () => {
  assert.equal(rows.length, 5);
  const j = rows[0];
  assert.equal(j.role, 'JURADORES');
  assert.equal(j.en, 'Oathkeepers');
  assert.equal(j.tree, 'Mace');
  assert.equal(j.compName, 'TEST ZVZ KITE');
  assert.equal(j.content, 'zvz');
  assert.equal(j.style, 'kite');
});

test('flatten uses the weapon when the role is generic', () => {
  const tank = rows.find((r) => r.role === 'Tank');
  assert.equal(tank.en, 'Incubus Mace');
  assert.equal(tank.tree, 'Mace');
});

test('search by Spanish slang, English name or accented spelling', () => {
  assert.deepEqual(roles(Builds.search(rows, 'maracas')), ['JURADORES']);
  assert.deepEqual(roles(Builds.search(rows, 'oathkeepers')), ['JURADORES']);
  assert.deepEqual(roles(Builds.search(rows, 'JURÁDORES')), ['JURADORES']);
});

test('short aliases match only their weapon', () => {
  assert.deepEqual(roles(Builds.search(rows, 'sc')), ['SHADOW']);
  assert.deepEqual(roles(Builds.search(rows, 'ga')), ['GA']);
});

test('a tree name finds the whole tree', () => {
  assert.deepEqual(roles(Builds.search(rows, 'mace')), ['JURADORES', 'Lecho (Demon Deff)', 'Tank']);
});

test('free text matches items, all words required', () => {
  assert.deepEqual(roles(Builds.search(rows, 'judicator')), ['JURADORES']);
  assert.deepEqual(roles(Builds.search(rows, 'demon armor')), ['Lecho (Demon Deff)']);
  assert.deepEqual(roles(Builds.search(rows, 'demon robe')), []);
});

test('filters combine with the query', () => {
  assert.equal(Builds.search(rows, '', { content: 'static' }).length, 2);
  assert.deepEqual(roles(Builds.search(rows, '', { category: 'tank', content: 'zvz' })), ['Lecho (Demon Deff)']);
  assert.deepEqual(roles(Builds.search(rows, 'mace', { style: 'kite' })), ['JURADORES', 'Lecho (Demon Deff)']);
  assert.equal(Builds.search(rows, '', {}).length, 5);
});

test('facets list the distinct filter values, sorted', () => {
  const f = Builds.facets(rows);
  assert.deepEqual(f.content, ['static', 'zvz']);
  assert.deepEqual(f.style, ['kite']);
  assert.deepEqual(f.category, ['dps', 'support', 'tank']);
  assert.deepEqual(f.tree, ['Arcane', 'Cursed', 'Mace']);
});

test('the weapon item decides the tree over a misleading role label', () => {
  const data = { comps: [{ id: 'x', name: 'X', content: 'gank', builds: [
    { role: 'GOLEM', category: 'tank', weapon: 'T8 Earthrune Staff' },
    { role: 'FILA 1', category: 'tank', weapon: 'T8 Staff of Balance' },
  ] }] };
  const [golem, fila] = Builds.flatten(data);
  assert.equal(golem.en, 'Earthrune Staff');
  assert.equal(golem.tree, Weapons.find('Earthrune Staff').tree);
  assert.equal(fila.en, 'Staff of Balance');
  assert.equal(fila.tree, 'Quarterstaff');
  assert.deepEqual(roles(Builds.search([golem, fila], 'golem')), ['GOLEM']);
  assert.deepEqual(roles(Builds.search([golem, fila], 'equilibrio')), ['FILA 1']);
});

test('matrix lists the distinct weapons per content and tree', () => {
  const m = Builds.matrix(rows);
  assert.deepEqual(m.contents, ['static', 'zvz']);
  assert.deepEqual(m.trees, ['Arcane', 'Cursed', 'Mace']);
  assert.deepEqual(m.cells.zvz.Mace, ['Bedrock Mace', 'Oathkeepers']);
  assert.deepEqual(m.cells.static.Mace, ['Incubus Mace']);
  assert.equal(m.cells.static.Arcane, undefined);
});

test('matrix counts a weapon once even if several builds use it', () => {
  const twice = rows.concat([Object.assign({}, rows[0], { role: 'JURADORES 2' })]);
  assert.deepEqual(Builds.matrix(twice).cells.zvz.Mace, ['Bedrock Mace', 'Oathkeepers']);
});

test('filter and facets by comp', () => {
  assert.deepEqual(Builds.facets(rows).compId, ['pve-static-test', 'zvz-kite-test']);
  assert.deepEqual(roles(Builds.search(rows, '', { compId: 'pve-static-test' })), ['SHADOW', 'Tank']);
});

test('role words (tank, dps, healer) find every build of that role', () => {
  assert.deepEqual(roles(Builds.search(rows, 'tank')), ['Lecho (Demon Deff)', 'Tank']);
  assert.deepEqual(roles(Builds.search(rows, 'tanque')), ['Lecho (Demon Deff)', 'Tank']);
  assert.deepEqual(roles(Builds.search(rows, 'dps')), ['SHADOW']);
});

test('Spanish tree names search the whole tree', () => {
  assert.deepEqual(roles(Builds.search(rows, 'maza')), ['JURADORES', 'Lecho (Demon Deff)', 'Tank']);
  assert.deepEqual(roles(Builds.search(rows, 'maldito')), ['SHADOW']);
  assert.equal(Builds.TREE_ES.Mace, 'Maza');
});

test('flatten records each build position inside its comp', () => {
  assert.equal(rows[2].index, 2);
  assert.equal(rows[3].index, 0);
});

test('byTree groups a tree by activity, then by weapon', () => {
  const t = Builds.byTree(rows, 'Mace');
  assert.deepEqual(t.map((a) => a.content), ['static', 'zvz']);
  assert.deepEqual(t[1].weapons.map((w) => w.en), ['Bedrock Mace', 'Oathkeepers']);
  assert.deepEqual(t[0].weapons[0].rows.map((r) => r.role), ['Tank']);
  assert.deepEqual(Builds.byTree(rows, 'Bow'), []);
});

test('byActivity lists the comps of an activity', () => {
  assert.deepEqual(Builds.byActivity(rows, 'zvz'),
    [{ compId: 'zvz-kite-test', compName: 'TEST ZVZ KITE', style: 'kite', count: 3 }]);
  assert.deepEqual(Builds.byActivity(rows, 'nope'), []);
});

test('compRoles groups a comp by role type in a fixed order', () => {
  const g = Builds.compRoles(rows, 'zvz-kite-test');
  assert.deepEqual(g.map((x) => x.category), ['tank', 'support']);
  assert.deepEqual(roles(g[1].rows), ['JURADORES', 'GA']);
  assert.equal(Builds.CATEGORY_ORDER[0], 'caller');
});

test('Spanish item names are searchable', () => {
  assert.deepEqual(roles(Builds.search(rows, 'tunica de clerigo')), ['JURADORES']);
});

test('validate checks the abilities field', () => {
  const d = clone(sample);
  d.comps[0].builds[0].abilities = { weapon: { q: 'SPEAR_LUNGE' }, hat: { a: 'X' } };
  d.comps[0].builds[1].abilities = { weapon: { q: 3 } };
  const errors = Builds.validate(d);
  assert.ok(errors.includes('comps[0].builds[0]: abilities slot "hat" is not an item field'));
  assert.ok(errors.includes('comps[0].builds[1]: abilities.weapon.q must be an ability id'));
  d.comps[0].builds[0].abilities = { weapon: { q: 'SPEAR_LUNGE', p: 'PASSIVE_X' } };
  d.comps[0].builds[1].abilities = undefined;
  assert.deepEqual(Builds.validate(d), []);
});

test('validate checks the suggest field like abilities, and that it adds only unconfirmed slots', () => {
  const d = clone(sample);
  d.comps[0].builds[0].suggest = { hat: { a: 'X' }, weapon: { w: '' } };
  d.comps[0].builds[1].abilities = { weapon: { q: 'SPEAR_LUNGE' } };
  d.comps[0].builds[1].suggest = { weapon: { q: 'OTHER', w: 'SPEAR_THROW' } };
  const errors = Builds.validate(d);
  assert.ok(errors.includes('comps[0].builds[0]: suggest slot "hat" is not an item field'));
  assert.ok(errors.includes('comps[0].builds[0]: suggest.weapon.w must be an ability id'));
  assert.ok(errors.includes('comps[0].builds[1]: suggest.weapon.q is already confirmed in abilities'));
  d.comps[0].builds[0].suggest = { weapon: { w: 'SPEAR_THROW' } };
  d.comps[0].builds[1].suggest = { weapon: { w: 'SPEAR_THROW' } };
  assert.deepEqual(Builds.validate(d), []);
});

test('compWeapons lists a comp\'s distinct weapons, most used first', () => {
  const rows = Builds.flatten(sample);
  const id = sample.comps[0].id;
  const list = Builds.compWeapons(rows, id);
  const names = rows.filter((r) => r.compId === id).map((r) => r.en);
  assert.equal(list.length, new Set(names).size);
  assert.equal(list.reduce((n, w) => n + w.count, 0), names.length);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].count >= list[i].count);
  assert.ok(list.every((w) => w.weapon && w.en));
  assert.deepEqual(Builds.compWeapons(rows, 'nope'), []);
});
