const test = require('node:test');
const assert = require('node:assert/strict');
const Items = require('../src/items');

test('parse reads tier, enchant and base name', () => {
  assert.deepEqual(Items.parse('T8.1 Bear Paws'), { tier: 8, enchant: 1, base: 'Bear Paws' });
  assert.deepEqual(Items.parse('T7 Avalonian Pork Omelette .1'), { tier: 7, enchant: 1, base: 'Avalonian Pork Omelette' });
  assert.deepEqual(Items.parse('Calming Potion'), { tier: null, enchant: 0, base: 'Calming Potion' });
});

test('id maps sheet names to game item ids', () => {
  assert.equal(Items.id('T8.1 Bear Paws'), 'T8_2H_DUALAXE_KEEPER@1');
  assert.equal(Items.id('T7 Major Gigantify Potion'), 'T7_POTION_REVIVE');
  assert.equal(Items.id('T7 Gigantify Potion'), 'T7_POTION_REVIVE');
  assert.equal(Items.id('Lymhurst Cape'), 'T8_CAPEITEM_FW_LYMHURST');
  assert.equal(Items.id('T9 Armor of Valor'), 'T8_ARMOR_PLATE_AVALON');
  assert.equal(Items.id('(unidentified thing)'), null);
  assert.equal(Items.id(null), null);
});

test('icon gives the render URL', () => {
  assert.equal(Items.icon('T8 Bear Paws'), 'https://render.albiononline.com/v1/item/T8_2H_DUALAXE_KEEPER.png?size=64');
  assert.equal(Items.icon('nothing'), null);
});

test('every tree tile weapon has an icon', () => {
  const TREE_ICON = require('../src/builds').TREE_ICON;
  const missing = Object.keys(TREE_ICON).filter((t) => !Items.id('T8 ' + TREE_ICON[t]));
  assert.deepEqual(missing, []);
  assert.equal(Object.keys(TREE_ICON).length, 18);
});
