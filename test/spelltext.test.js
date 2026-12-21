const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../data/spell-text.json');

test('spell-text resolves placeholders and units', () => {
  const e = T.spells.ELECTRICSHOCK;
  assert.equal(e.name[0], 'Descarga eléctrica');
  assert.ok(!/\$/.test(e.desc[0]));
  assert.ok(e.vals.some((x) => x.v === 11 && x.u === 'm'));
  assert.ok(e.vals.some((x) => x.v === 20.18 && x.k === 'dmg'));
  assert.deepEqual(e.stats, { energy: 0, rel: false, cast: 0, range: 0, cd: 45 });
});

test('locareferences fill {n} and consumables use the enchant spell', () => {
  assert.equal(T.consumables['T7_MEAL_OMELETTE_AVALON@1'], 'FOOD_BUFF_CASTSPEED_CDR_AVALON_P6');
  const om = T.spells.FOOD_BUFF_CASTSPEED_CDR_AVALON_P6;
  assert.deepEqual(om.vals.slice(0, 3).map((x) => [x.v, x.u]), [[10.5, '%'], [8.4, '%'], [6.89, '%']]);
  assert.equal(om.kind, 'food');
});

test('item IP table', () => {
  assert.deepEqual(T.items.HEAD_PLATE_KEEPER, { ip8: 1175, slot: 'head' });
  assert.equal(T.items['2H_SHAPESHIFTER_KEEPER'].slot, 'mainhand_2h');
});
