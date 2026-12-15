const test = require('node:test');
const assert = require('node:assert/strict');
const Aliases = require('../src/aliases');

test('normalize strips accents, case and extra spaces', () => {
  assert.equal(Aliases.normalize('ÍNCUBO'), 'incubo');
  assert.equal(Aliases.normalize('  GUADAÑA   DE ALMAS '), 'guadana de almas');
  assert.equal(Aliases.normalize(null), '');
});

test('resolve finds the weapon inside a sheet role label', () => {
  assert.deepEqual(pick(Aliases.resolve('Lecho (Demon Deff)')), { en: 'Bedrock Mace', tree: 'Mace' });
  assert.deepEqual(pick(Aliases.resolve('MAZA 1H (Caller)')), { en: 'Mace', tree: 'Mace' });
  assert.deepEqual(pick(Aliases.resolve('JURADORES')), { en: 'Oathkeepers', tree: 'Mace' });
});

test('resolve prefers the longest alias', () => {
  assert.equal(Aliases.resolve('HOJ/GOLEM').en, 'Earthrune Staff');
  assert.equal(Aliases.resolve('GUADAÑA INFERNAL').en, 'Infernal Scythe');
  assert.equal(Aliases.resolve('MALDI DE VIDA').en, 'Lifecurse Staff');
});

test('resolve only matches whole words', () => {
  assert.equal(Aliases.resolve('GALATINAS').en, 'Galatine Pair');
  assert.equal(Aliases.resolve('MISTPIERCER').en, 'Mistpiercer');
  assert.equal(Aliases.resolve('nothing here'), null);
});

test('English names resolve too', () => {
  assert.equal(Aliases.resolve('Oathkeepers').tree, 'Mace');
  assert.equal(Aliases.resolve('Heavy Mace').en, 'Heavy Mace');
});

test('unknown sheet terms resolve to tree "?"', () => {
  assert.equal(Aliases.resolve('PASILLO').tree, '?');
  assert.equal(Aliases.resolve('ARBOL').tree, '?');
});

test('lookup is an exact alias match', () => {
  assert.equal(Aliases.lookup('maracas').en, 'Oathkeepers');
  assert.equal(Aliases.lookup('SC').en, 'Shadowcaller');
  assert.equal(Aliases.lookup('mar'), null);
});

function pick(e) {
  return e && { en: e.en, tree: e.tree };
}

test('every weapon alias uses the game name, so it matches the weapon item', () => {
  const Weapons = require('../src/weapons');
  const wrong = Aliases.TABLE
    .filter((row) => !['Generic', '?', 'Mount'].includes(row[2]))
    .filter((row) => { const w = Weapons.find(row[1]); return !w || w.tree !== row[2]; })
    .map((row) => row[0][0] + ' -> ' + row[1] + ' (' + row[2] + ')');
  assert.deepEqual(wrong, []);
});

test('hoj and golem are separate weapons', () => {
  assert.equal(Aliases.lookup('hoj').en, 'Hand of Justice');
  assert.equal(Aliases.lookup('golem').en, 'Earthrune Staff');
});
