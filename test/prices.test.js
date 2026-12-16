const test = require('node:test');
const assert = require('node:assert/strict');
const Prices = require('../src/prices');

test('level is tier plus enchant from the sheet, or 8 when the sheet tier is not used', () => {
  assert.equal(Prices.level('T9 Armor of Valor', true), 9);
  assert.equal(Prices.level('T7.1 Bear Paws', true), 8);
  assert.equal(Prices.level('T7 Avalonian Pork Omelette .1', true), 8);
  assert.equal(Prices.level('T7 Fiend Cowl', false), 8);
  assert.equal(Prices.level('Armor of Valor', true), null);
  assert.equal(Prices.level('Armor of Valor', false), 8);
});

test('variants lists every equivalent id, highest tier first, enchant 0 to 4', () => {
  assert.deepEqual(Prices.variants('T9 Armor of Valor', 9),
    ['T8_ARMOR_PLATE_AVALON@1', 'T7_ARMOR_PLATE_AVALON@2', 'T6_ARMOR_PLATE_AVALON@3', 'T5_ARMOR_PLATE_AVALON@4']);
  assert.deepEqual(Prices.variants('T7 Fiend Cowl', 8),
    ['T8_HEAD_CLOTH_HELL', 'T7_HEAD_CLOTH_HELL@1', 'T6_HEAD_CLOTH_HELL@2', 'T5_HEAD_CLOTH_HELL@3', 'T4_HEAD_CLOTH_HELL@4']);
  assert.deepEqual(Prices.variants('Nope Sword', 8), []);
});

test('buildIds: gear at its default level in every version, consumables and mount as stored', () => {
  const zvz = { content: 'zvz', chest: 'T9 Armor of Valor', food: 'T7 Avalonian Pork Omelette .1', offhand: '', mount: '' };
  assert.deepEqual(Prices.buildIds(zvz),
    ['T8_ARMOR_PLATE_AVALON@1', 'T7_ARMOR_PLATE_AVALON@2', 'T6_ARMOR_PLATE_AVALON@3', 'T5_ARMOR_PLATE_AVALON@4',
      'T7_MEAL_OMELETTE_AVALON@1']);
  const gank = { content: 'gank', head: 'T7 Fiend Cowl', mount: 'T8 Riding Horse', potion: 'Nope Potion' };
  assert.deepEqual(Prices.buildIds(gank),
    ['T8_HEAD_CLOTH_HELL', 'T7_HEAD_CLOTH_HELL@1', 'T6_HEAD_CLOTH_HELL@2', 'T5_HEAD_CLOTH_HELL@3', 'T4_HEAD_CLOTH_HELL@4',
      'T8_MOUNT_HORSE']);
});

test('chunk keeps each comma-joined group under the length limit', () => {
  const ids = ['AAAA', 'BBBB', 'CCCC', 'DDDD', 'EEEE'];
  assert.deepEqual(Prices.chunk(ids, 9), [['AAAA', 'BBBB'], ['CCCC', 'DDDD'], ['EEEE']]);
  assert.deepEqual(Prices.chunk([], 9), []);
});

test('reduce keeps the lowest recent sell price per item, city and quality', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  const rows = [
    { item_id: 'X', city: 'Martlock', quality: 1, sell_price_min: 100, sell_price_min_date: '2026-12-16T08:00:00' },
    { item_id: 'X', city: 'Martlock', quality: 4, sell_price_min: 250, sell_price_min_date: '2026-12-15T08:00:00' },
    { item_id: 'X', city: 'Lymhurst', quality: 2, sell_price_min: 0, sell_price_min_date: '0001-01-01T00:00:00' },
    { item_id: 'X', city: 'Thetford', quality: 1, sell_price_min: 90, sell_price_min_date: '2026-12-01T08:00:00' },
    { item_id: 'X', city: 'Black Market', quality: 1, sell_price_min: 50, sell_price_min_date: '2026-12-16T08:00:00' },
    { item_id: 'Y', city: 'Martlock', quality: 1, sell_price_min: 0, sell_price_min_date: '0001-01-01T00:00:00' },
  ];
  assert.deepEqual(Prices.reduce(rows, now, 7), { X: { Martlock: [100, 0, 0, 250, 0] } });
});

test('extras and cities', () => {
  assert.deepEqual(Prices.EXTRAS, { bottles: 'UNIQUE_GVGTOKEN_GENERIC', mount: 'T5_MOUNT_COUGAR_KEEPER', hammer: 'T6_2H_TOOL_SIEGEHAMMER' });
  assert.equal(Prices.CITIES[0], 'Martlock');
  assert.ok(!Prices.CITIES.includes('Black Market'));
});

test('history averages the most recent week of sales within the window, weighted by count, with its age in days', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  const rows = [
    { item_id: 'X', location: 'Martlock', quality: 1, data: [
      { item_count: 1, avg_price: 999, timestamp: '2026-11-01T00:00:00' }, // older than the window
      { item_count: 1, avg_price: 100, timestamp: '2026-12-01T00:00:00' }, // outside the latest week
      { item_count: 3, avg_price: 200, timestamp: '2026-12-10T00:00:00' },
      { item_count: 1, avg_price: 600, timestamp: '2026-12-12T00:00:00' },
    ] },
    { item_id: 'X', location: 'Lymhurst', quality: 4, data: [{ item_count: 2, avg_price: 50, timestamp: '2026-11-20T00:00:00' }] },
    { item_id: 'X', location: 'Black Market', quality: 1, data: [{ item_count: 2, avg_price: 5, timestamp: '2026-12-15T00:00:00' }] },
    { item_id: 'Y', location: 'Martlock', quality: 1, data: [{ item_count: 2, avg_price: 70, timestamp: '2026-10-01T00:00:00' }] },
  ];
  // [price q1..q5, days since that quality's latest sale q1..q5]
  assert.deepEqual(Prices.history(rows, now, 30, 7),
    { X: { Martlock: [300, 0, 0, 0, 0, 4, 0, 0, 0, 0], Lymhurst: [0, 0, 0, 50, 0, 0, 0, 0, 26, 0] } });
});
