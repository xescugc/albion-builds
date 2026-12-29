const test = require('node:test');
const assert = require('node:assert/strict');
const Spells = require('../src/spells');

test('ability names in Spanish and English', () => {
  assert.equal(Spells.es('SPEAR_LUNGE'), 'Golpe acuchillador');
  assert.equal(Spells.en('SPEAR_LUNGE'), 'Lunging Strike');
  assert.equal(Spells.es('NOPE'), null);
});

test('ability icon from the render service', () => {
  assert.equal(Spells.icon('SPEAR_LUNGE'), 'https://render.albiononline.com/v1/spell/SPEAR_LUNGE.png?size=64');
  assert.equal(Spells.icon('NOPE'), null);
});

test('weaponE gives the fixed E ability of a weapon, any tier or enchant', () => {
  assert.equal(Spells.weaponE('T8_2H_GLAIVE'), 'SHOVEL');
  assert.equal(Spells.weaponE('T6_MAIN_MACE@2'), 'MACELEAP');
  assert.equal(Spells.es(Spells.weaponE('T7_2H_LONGBOW')), 'Lluvia de flechas');
  assert.equal(Spells.weaponE('T8_HEAD_PLATE_SET1'), null);
  assert.equal(Spells.weaponE(null), null);
});

test('slots lists the ability slots an item has in game, in game order', () => {
  assert.deepEqual(Spells.slots('weapon', 'T8_2H_GLAIVE'), ['q', 'w', 'e', 'p']);
  assert.deepEqual(Spells.slots('head', 'T8_HEAD_PLATE_SET1'), ['a', 'p']);
  assert.deepEqual(Spells.slots('shoes', 'T8_SHOES_CLOTH_SET1'), ['a', 'p']);
  assert.deepEqual(Spells.slots('chest', 'T8_ARMOR_CLOTH_SET1'), ['a', 'p']);
  assert.deepEqual(Spells.slots('chest', 'T7_ARMOR_PLATE_SET3@1'), ['a', 'p', 'p2']);
  assert.deepEqual(Spells.slots('chest', 'T7_ARMOR_PLATE_ROYAL'), ['a', 'p', 'p2']);
  assert.deepEqual(Spells.slots('offhand', 'T8_OFF_SHIELD'), []);
  assert.deepEqual(Spells.slots('chest', null), []);
});

test('number: an ability\'s place in its item list, as the sheets number them', () => {
  assert.strictEqual(Spells.number('T8_2H_DUALMACE_AVALON', 'q', 'SACRED_GROUND'), 3);
  assert.strictEqual(Spells.number('T8_2H_DUALMACE_AVALON@1', 'w', 'GUARDRUNE'), 3);
  assert.strictEqual(Spells.number('T8_2H_DUALMACE_AVALON', 'p', 'PASSIVE_ENERGYCHANCE_MACE'), 2);
  assert.strictEqual(Spells.number('T8_ARMOR_PLATE_HELL', 'a', 'REFLECTAREA'), 3);
  assert.strictEqual(Spells.number('T8_ARMOR_PLATE_HELL', 'p', 'PASSIVE_ARMOR_MR_AR'), 1);
  assert.strictEqual(Spells.number('T8_ARMOR_PLATE_HELL', 'p2', 'PASSIVE_PLATEARMOR_HEALTH_REDUCTION'), 1);
  assert.strictEqual(Spells.number('T8_ARMOR_PLATE_HELL', 'a', 'NOT_A_SPELL'), null);
});
