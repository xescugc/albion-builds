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

test('icon always shows the T8 (or highest) version, without enchant', () => {
  assert.equal(Items.icon('T8 Bear Paws'), 'https://render.albiononline.com/v1/item/T8_2H_DUALAXE_KEEPER.png?size=64');
  assert.equal(Items.icon('T4.4 Incubus Mace'), 'https://render.albiononline.com/v1/item/T8_MAIN_MACE_HELL.png?size=64');
  assert.equal(Items.icon('T3.1 Calming Potion'), 'https://render.albiononline.com/v1/item/T7_POTION_MOB_RESET.png?size=64');
  assert.equal(Items.icon('Command Mammoth'), 'https://render.albiononline.com/v1/item/T8_MOUNT_MAMMOTH_BATTLE@1.png?size=64');
  assert.equal(Items.icon('nothing'), null);
});

test('every tree tile weapon has an icon', () => {
  const TREE_ICON = require('../src/builds').TREE_ICON;
  const missing = Object.keys(TREE_ICON).filter((t) => !Items.id('T8 ' + TREE_ICON[t]));
  assert.deepEqual(missing, []);
  assert.equal(Object.keys(TREE_ICON).length, 18);
});

test('es gives the Spanish name without tier words', () => {
  assert.equal(Items.es('T8.1 Bear Paws'), 'Patas de oso');
  assert.equal(Items.es('T8 Assassin Hood'), 'Capucha de asesino');
  assert.equal(Items.es('nothing'), null);
});

test('tierLabel gives the tier the sheet asks for, with enchant', () => {
  assert.equal(Items.tierLabel('T9 Armor of Valor'), 'T9');
  assert.equal(Items.tierLabel('T7.1 Whispering Bow'), 'T7.1');
  assert.equal(Items.tierLabel('T8 Black Monk Staff'), 'T8');
  assert.equal(Items.tierLabel('Royal Robe'), null);
  assert.equal(Items.tierLabel(null), null);
});

test('ref gives the base id and the tiers an item exists in', () => {
  assert.deepEqual(Items.ref('T9 Armor of Valor'), { suffix: 'ARMOR_PLATE_AVALON', tiers: [4, 5, 6, 7, 8] });
  assert.deepEqual(Items.ref('T7 Avalonian Pork Omelette .1'), { suffix: 'MEAL_OMELETTE_AVALON', tiers: [3, 5, 7] });
  assert.equal(Items.ref('Nope Sword'), null);
  assert.equal(Items.ref(''), null);
});
