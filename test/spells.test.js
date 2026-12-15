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
