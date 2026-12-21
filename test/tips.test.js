const test = require('node:test');
const assert = require('node:assert/strict');
const Tips = require('../src/tips');
const REAL = require('../data/spell-text.json');

const C = { prog: { mainhand_2h: 1.0918, head: 1.0918 }, energy: 1.0918, heal: 0.6634, quality: [0, 20, 40, 60, 100] };
const text = (line) => line.map((p) => p.text).join('');

test('itemPower adds enchant levels and quality', () => {
  assert.equal(Tips.itemPower(1175, 9, 1, C), 1275);
  assert.equal(Tips.itemPower(1175, 8, 5, C), 1275);
});

test('numbers and times as the game writes them, with a Spanish comma', () => {
  assert.equal(Tips.num(10.5), '10,5');
  assert.equal(Tips.num(6.89), '6,89');
  assert.equal(Tips.num(2149), '2149');
  assert.equal(Tips.time(117), '1m 57s');
  assert.equal(Tips.time(1800), '30m 00s');
  assert.equal(Tips.time(1.5), '1,5s');
  assert.equal(Tips.time(3), '3s');
});

test('colour tags split into parts', () => {
  assert.deepEqual(Tips.tags('[dmg]49 de daño[/dmg] x'), [{ text: '49 de daño', cls: 'dmg' }, { text: ' x', cls: null }]);
});

test('scaling matches the in-game screenshots (IP 1866, 2H mace)', () => {
  const data = { consts: C, items: { M: { ip8: 1866, slot: 'mainhand_2h' } }, consumables: {},
    spells: { X: { name: ['X', 'X'], desc: ['{0} {1} {2}', ''], kind: 'ability',
      vals: [{ v: 50, u: '', k: 'heal' }, { v: 400, u: '', k: 'shield' }, { v: null, u: '' }],
      stats: { energy: 20, rel: false, cast: 0, range: 2, cd: 30 } } } };
  const r = Tips.render(data, 'X', { item: 'M', level: 8, quality: 1 });
  assert.equal(text(r.lines[0]), '148 ≈2060 —');
  assert.deepEqual(r.stats[0], ['Coste de energía', '103']);
  assert.deepEqual(r.stats[3], ['Tiempo de espera', '30s']);
  assert.equal(r.sub, 'a 1866 de poder, sin maestría');
});

test('damage: Electric Discharge 20.18 → 49 at IP 1000', () => {
  const data = { consts: C, items: { H: { ip8: 1000, slot: 'head' } }, consumables: {},
    spells: { E: { name: ['E', 'E'], desc: ['{0}', ''], kind: 'ability', vals: [{ v: 20.18, u: '', k: 'dmg' }],
      stats: { energy: 0, rel: false, cast: 0, range: 0, cd: 45 } } } };
  assert.equal(Tips.render(data, 'E', { item: 'H', level: 8, quality: 1 }).lines[0][0].text, '49');
});

test('unknown spell → null', () => {
  assert.equal(Tips.render({ spells: {} }, 'NOPE', {}), null);
});

test('real data: food, potion and Electric Discharge read as in game', () => {
  const om = Tips.render(REAL, 'FOOD_BUFF_CASTSPEED_CDR_AVALON_P6', { item: null });
  const omText = om.lines.map(text).join('\n');
  ['10,5%', '8,4%', '6,89%', '30m 00s'].forEach((s) => assert.ok(omText.includes(s), s));
  const pot = Tips.render(REAL, 'POTION_MAXHP_P5', { item: null });
  const potText = pot.lines.map(text).join('\n');
  ['2149%', '119%'].forEach((s) => assert.ok(potText.includes(s), s));
  assert.deepEqual(pot.stats[pot.stats.length - 1], ['Tiempo de espera', '2m 00s']);
  const ed = Tips.render(REAL, 'ELECTRICSHOCK', { item: 'HEAD_PLATE_KEEPER', level: 8, quality: 1 });
  assert.equal(ed.sub, 'a 1175 de poder, sin maestría');
  const edText = ed.lines.map(text).join('\n');
  ['11m', '1,5s'].forEach((s) => assert.ok(edText.includes(s), s));
});

test('a passive (no cost, cast, range or cooldown) shows no stat rows, like the game', () => {
  const data = { consts: C, items: {}, consumables: {},
    spells: { P: { name: ['P', 'P'], desc: ['x', ''], kind: 'ability', vals: [],
      stats: { energy: 0, rel: false, cast: 0, range: 0, cd: 0 } } } };
  assert.deepEqual(Tips.render(data, 'P', {}).stats, []);
});
