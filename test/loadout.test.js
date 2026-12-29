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

test('text: plain copy with English name and Spanish in brackets, empty slots left out', () => {
  const row = {
    role: 'JURADORES T8', weapon: 'T8 Oathkeepers', offhand: null, head: 'T7 Assassin Hood',
    chest: 'T8 Demon Armor', shoes: 'T7 Stalker Shoes', cape: 'T7 Smuggler Cape',
    food: 'T7 Avalonian Pork Omelette .1', potion: 'T7 Gigantify Potion', mount: null,
  };
  assert.strictEqual(Loadout.text(row), [
    'Build: JURADORES T8',
    'Weapon: T8 Oathkeepers (Juradores)',
    '  E: Blessed Aurora (' + require('../src/spells').es('BLESSED_MACES') + ')',
    'Head: T7 Assassin Hood (Capucha de asesino)',
    'Armor: T8 Demon Armor (Armadura de demonio)',
    'Shoes: T7 Stalker Shoes (Zapatos de acechador)',
    'Cape: T7 Smuggler Cape (Capa de Contrabandista)',
    'Food: T7.1 Avalonian Pork Omelette (Tortilla de cerdo avaloniana)',
    'Potion: T7 Gigantify Potion (Poción de gigantismo)',
  ].join('\n'));
});

test('text: offhand and mount lines appear when the build has them', () => {
  const t = Loadout.text({ role: 'X', weapon: 'T8 Mace', offhand: 'T8 Muisak', mount: 'T8 Swiftclaw' });
  assert.match(t, /^Off-hand: T8 Muisak/m);
  assert.match(t, /^Mount: T8 Swiftclaw/m);
});

test('text: abilities under each item (Q W E and passive), suggestions filled in, alternatives with "/"', () => {
  const t = Loadout.text({
    role: 'JURADORES T8', weapon: 'T8 Oathkeepers', head: 'T7 Assassin Hood', chest: 'T8 Demon Armor', shoes: 'T7 Stalker Shoes',
    abilities: {
      weapon: { q: 'SACRED_GROUND', w: 'GUARDRUNE', p: 'PASSIVE_ENERGYCHANCE_MACE', p_or: 'PASSIVE_CD_REDUCTION' },
      chest: { a: 'REFLECTAREA', p: 'PASSIVE_CD_REDUCTION' },
    },
    suggest: { shoes: { a: 'DMG_BLINK' } },
  });
  assert.strictEqual(t, [
    'Build: JURADORES T8',
    'Weapon: T8 Oathkeepers (Juradores)',
    '  Q: Sacred Ground (Tierra sagrada) · W: Guard Rune (Runa guardiana) · E: Blessed Aurora (' + require('../src/spells').es('BLESSED_MACES') + ')' +
      ' · Passive: Energetic (Enérgico) / Quick Thinker (Decisiones rápidas)',
    'Head: T7 Assassin Hood (Capucha de asesino)',
    'Armor: T8 Demon Armor (Armadura de demonio)',
    '  R: Protection of the Fiends (Protección de los diablos) · Passive: Quick Thinker (Decisiones rápidas)',
    'Shoes: T7 Stalker Shoes (Zapatos de acechador)',
    '  F: Raging Blink (Destello embravecido)',
  ].join('\n'));
});

test('text: language "es" uses Spanish labels and names, keeping tier and enchant', () => {
  const t = Loadout.text({
    role: 'JURADORES T8', weapon: 'T8 Oathkeepers', food: 'T7 Avalonian Pork Omelette .1',
    abilities: { weapon: { q: 'SACRED_GROUND', p: 'PASSIVE_ENERGYCHANCE_MACE' } },
  }, 'es');
  assert.strictEqual(t, [
    'Build: JURADORES T8',
    'Arma: T8 Juradores',
    '  Q: Tierra sagrada · E: ' + require('../src/spells').es('BLESSED_MACES') + ' · Pasiva: Enérgico',
    'Comida: T7.1 Tortilla de cerdo avaloniana',
  ].join('\n'));
});

test('text: language "en" is English only; "both" also names abilities in Spanish', () => {
  const row = { role: 'X', weapon: 'T8 Oathkeepers', abilities: { weapon: { q: 'SACRED_GROUND' } } };
  assert.strictEqual(Loadout.text(row, 'en').split('\n')[1], 'Weapon: T8 Oathkeepers');
  assert.match(Loadout.text(row, 'en'), /Q: Sacred Ground ·/);
  assert.match(Loadout.text(row, 'both'), /Q: Sacred Ground \(Tierra sagrada\) ·/);
});
