const test = require('node:test');
const assert = require('node:assert/strict');
const Weapons = require('../src/weapons');

test('find strips the tier prefix and returns English, Spanish and tree', () => {
  const w = Weapons.find('T8.1 Bear Paws');
  assert.equal(w.en, 'Bear Paws');
  assert.equal(w.es, 'Patas de oso');
  assert.equal(w.tree, 'Axe');
});

test('find knows artifact and shapeshifter weapons', () => {
  assert.equal(Weapons.find('T8 Staff of Balance').tree, 'Quarterstaff');
  assert.equal(Weapons.find('Weeping Repeater').tree, 'Crossbow');
  assert.equal(Weapons.find('T8 Dagger Pair').tree, 'Dagger');
  assert.equal(Weapons.find('Prowling Staff').tree, 'Shapeshifter');
  assert.equal(Weapons.find('Oathkeepers').tree, 'Mace');
});

test('find knows mounts', () => {
  assert.equal(Weapons.find('T8.1 Command Mammoth').tree, 'Mount');
});

test('find returns null for non-weapons and unreadable text', () => {
  assert.equal(Weapons.find('Mistcaller'), null);
  assert.equal(Weapons.find('(unreadable two-handed weapon, gold)'), null);
  assert.equal(Weapons.find(null), null);
});
