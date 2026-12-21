const test = require('node:test');
const assert = require('node:assert/strict');
const Loadout = require('../src/loadout');

const row = {
  role: 'GUJA', content: 'arena', category: 'tank',
  weapon: 'T8 Glaive', head: 'T8 Guardian Helmet', food: 'T8 Beef Stew', potion: 'T7 Gigantify Potion',
  abilities: { weapon: { q: 'SPEAR_LUNGE', w: 'FORESTOFSPEARS', w_or: 'LEGBREAKER', p: 'PASSIVE_SLOWPOISON' } },
  suggest: { head: { a: 'BLOCK', p: 'PASSIVE_MR_AR' } },
};

test('defaults: bottles and Swiftclaw for ZvZ, siege hammer for tanks', () => {
  assert.deepEqual(Loadout.defaults({ content: 'zvz', category: 'dps' }), { bottles: true, hammer: false, swiftclaw: true });
  assert.deepEqual(Loadout.defaults({ content: 'gank', category: 'tank' }), { bottles: false, hammer: true, swiftclaw: false });
});

test('build turns a row into the game loadout JSON with chosen versions and abilities', () => {
  const chosen = { weapon: 'T7_2H_GLAIVE@1' };
  const out = Loadout.build(row, chosen, { quality: 4, bottles: false, hammer: false, swiftclaw: false });
  assert.deepEqual(out, {
    version: 1,
    name: 'GUJA',
    equipment: [
      { item: 'T7_2H_GLAIVE@1', quality: 4, activeSpells: ['SPEAR_LUNGE', 'FORESTOFSPEARS', 'SHOVEL'], passiveSpells: ['PASSIVE_SLOWPOISON'] },
      { item: 'T8_HEAD_PLATE_SET3', quality: 4, activeSpells: ['BLOCK'], passiveSpells: ['PASSIVE_MR_AR'] },
      { item: 'T8_MEAL_STEW', stack: 3 },
      { item: 'T7_POTION_REVIVE', stack: 10 },
    ],
  });
});

test('extras go to the inventory; Swiftclaw takes the mount slot when the build has none', () => {
  const out = Loadout.build({ role: 'X', weapon: 'T8 Glaive' }, {}, { quality: 1, bottles: true, hammer: true, swiftclaw: true });
  assert.deepEqual(out.equipment.slice(1), [{ item: 'T5_MOUNT_COUGAR_KEEPER', quality: 1 }]);
  assert.deepEqual(out.inventory, [{ item: 'UNIQUE_GVGTOKEN_GENERIC', stack: 10 }, { item: 'T6_2H_TOOL_SIEGEHAMMER', quality: 1 }]);
  const mounted = Loadout.build({ role: 'X', mount: 'T8 Riding Horse' }, {}, { quality: 1, bottles: false, hammer: false, swiftclaw: true });
  assert.deepEqual(mounted.equipment, [{ item: 'T8_MOUNT_HORSE', quality: 1 }]);
  assert.deepEqual(mounted.inventory, [{ item: 'T5_MOUNT_COUGAR_KEEPER', quality: 1 }]);
});

test('names are cut to the 40 characters the game takes', () => {
  assert.equal(Loadout.build({ role: 'A'.repeat(50) }, {}, { quality: 1 }).name.length, 40);
});

test('build uses the chosen level for items without a sheet tier', () => {
  const out = Loadout.build({ role: 'X', content: 'gank', head: 'T7 Fiend Cowl' }, {}, { quality: 1, level: 10 });
  assert.equal(out.equipment[0].item, 'T8_HEAD_CLOTH_HELL@2');
});
