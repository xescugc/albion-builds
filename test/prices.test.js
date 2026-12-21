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

test('level: the chosen tier is used when the sheet tier is not', () => {
  assert.equal(Prices.level('T7 Fiend Cowl', false, 10), 10);
  assert.equal(Prices.level('T9 Armor of Valor', true, 10), 9);
  assert.deepEqual(Prices.LEVELS, [6, 7, 8, 9, 10, 11]);
});

test('buildIds: without a sheet tier, every level that can be chosen', () => {
  const ids = Prices.buildIds({ content: 'gank', head: 'T7 Fiend Cowl' });
  assert.ok(ids.includes('T6_HEAD_CLOTH_HELL'));
  assert.ok(ids.includes('T8_HEAD_CLOTH_HELL@3'));
  assert.ok(!ids.includes('T8_HEAD_CLOTH_HELL@4'));
  assert.equal(new Set(ids).size, ids.length);
});

test('buildCost at a chosen level', () => {
  const cost = Prices.buildCost({ content: 'gank', head: 'T7 Fiend Cowl' }, TABLE, 'Martlock', 1, 10);
  assert.deepEqual(cost.slots[0].ids, Prices.variants('T7 Fiend Cowl', 10));
});

test('variants lists every equivalent id, highest tier first, enchant 0 to 4', () => {
  assert.deepEqual(Prices.variants('T9 Armor of Valor', 9),
    ['T8_ARMOR_PLATE_AVALON@1', 'T7_ARMOR_PLATE_AVALON@2', 'T6_ARMOR_PLATE_AVALON@3', 'T5_ARMOR_PLATE_AVALON@4']);
  assert.deepEqual(Prices.variants('T7 Fiend Cowl', 8),
    ['T8_HEAD_CLOTH_HELL', 'T7_HEAD_CLOTH_HELL@1', 'T6_HEAD_CLOTH_HELL@2', 'T5_HEAD_CLOTH_HELL@3', 'T4_HEAD_CLOTH_HELL@4']);
  assert.deepEqual(Prices.variants('Nope Sword', 8), []);
});

test('buildIds: gear in every version, consumables and mount as stored', () => {
  const zvz = { content: 'zvz', chest: 'T9 Armor of Valor', food: 'T7 Avalonian Pork Omelette .1', offhand: '', mount: '' };
  assert.deepEqual(Prices.buildIds(zvz),
    ['T8_ARMOR_PLATE_AVALON@1', 'T7_ARMOR_PLATE_AVALON@2', 'T6_ARMOR_PLATE_AVALON@3', 'T5_ARMOR_PLATE_AVALON@4',
      'T7_MEAL_OMELETTE_AVALON@1']);
  const gank = { content: 'gank', head: 'T7 Fiend Cowl', mount: 'T8 Riding Horse', potion: 'Nope Potion' };
  const g = Prices.buildIds(gank);
  ['T8_HEAD_CLOTH_HELL', 'T7_HEAD_CLOTH_HELL@1', 'T6_HEAD_CLOTH_HELL@2', 'T5_HEAD_CLOTH_HELL@3', 'T4_HEAD_CLOTH_HELL@4',
    'T8_MOUNT_HORSE'].forEach((id) => assert.ok(g.includes(id), id));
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

const TABLE = {
  items: {
    'T8_HEAD_CLOTH_HELL': { Martlock: [900, 0, 0, 0, 0] },
    'T6_HEAD_CLOTH_HELL@2': { Martlock: [0, 0, 0, 700, 0], Lymhurst: [0, 0, 0, 100, 0] },
    'T5_HEAD_CLOTH_HELL@3': { Lymhurst: [0, 0, 0, 50, 0] },
  },
  sold: {
    'T7_HEAD_CLOTH_HELL@1': { Martlock: [0, 0, 0, 500, 650, 0, 0, 0, 2, 9] },
    'T8_MOUNT_HORSE': { Bridgewatch: [30, 0, 0, 0, 0, 40, 0, 0, 0, 0] },
  },
};

test('estimate prefers recent sales, then current listings, at the minimum quality or above', () => {
  assert.deepEqual(Prices.estimate(TABLE, 'T7_HEAD_CLOTH_HELL@1', 'Martlock', 4), { price: 500, source: 'sold', age: 2 });
  assert.deepEqual(Prices.estimate(TABLE, 'T7_HEAD_CLOTH_HELL@1', 'Martlock', 5), { price: 650, source: 'sold', age: 9 });
  assert.deepEqual(Prices.estimate(TABLE, 'T6_HEAD_CLOTH_HELL@2', 'Martlock', 4), { price: 700, source: 'listed', age: 0 });
  assert.equal(Prices.estimate(TABLE, 'T8_HEAD_CLOTH_HELL', 'Martlock', 4), null);
  assert.equal(Prices.estimate(TABLE, 'NOPE', 'Martlock', 1), null);
});

test('cheapest picks the cheapest version in the city, else the cheapest other city', () => {
  const ids = Prices.variants('T7 Fiend Cowl', 8);
  assert.deepEqual(Prices.cheapest(TABLE, ids, 'Martlock', 4),
    { id: 'T7_HEAD_CLOTH_HELL@1', price: 500, source: 'sold', age: 2, city: 'Martlock' });
  assert.deepEqual(Prices.cheapest(TABLE, ['T8_MOUNT_HORSE'], 'Martlock', 1),
    { id: 'T8_MOUNT_HORSE', price: 30, source: 'sold', age: 40, city: 'Bridgewatch' });
  assert.equal(Prices.cheapest(TABLE, ['NOPE'], 'Martlock', 1), null);
});

test('buildCost prices every slot at its cheapest version and adds them up; quality is for gear only', () => {
  const row = { content: 'gank', head: 'T7 Fiend Cowl', cape: 'T8 Caerleon Cape', mount: 'T8 Riding Horse', potion: 'Nope Potion' };
  const cost = Prices.buildCost(row, TABLE, 'Martlock', 4);
  assert.deepEqual(cost.slots.map((s) => [s.slot, s.choice && s.choice.id]),
    [['head', 'T7_HEAD_CLOTH_HELL@1'], ['cape', null], ['mount', 'T8_MOUNT_HORSE']]);
  assert.equal(cost.total, 530);
  assert.equal(cost.missing, 1);
});

test('short silver amounts', () => {
  assert.equal(Prices.short(950), '950');
  assert.equal(Prices.short(41234), '41k');
  assert.equal(Prices.short(1234567), '1,23M');
  assert.equal(Prices.short(12500000), '12,5M');
});

test('version labels an id as tier.enchant', () => {
  assert.equal(Prices.version('T7_HEAD_CLOTH_HELL@1'), '7.1');
  assert.equal(Prices.version('T8_2H_GLAIVE'), '8.0');
  assert.equal(Prices.version('UNIQUE_GVGTOKEN_GENERIC'), '');
});

test('bands splits totals by rank into cheap (0), middle (1) and expensive (2) thirds', () => {
  assert.deepEqual(Prices.bands([10, 400000000, 30, 20, 50, 40]), [0, 2, 1, 0, 2, 1]);
  assert.deepEqual(Prices.bands([5, 5, 5]), [0, 0, 0]);
  assert.deepEqual(Prices.bands([7]), [0]);
  assert.deepEqual(Prices.bands([]), []);
});

test('buildCost counts potions as a stack of 10', () => {
  const table = { items: { T7_POTION_REVIVE: { Martlock: [120, 0, 0, 0, 0] } }, sold: {} };
  const cost = Prices.buildCost({ content: 'gank', potion: 'T7 Gigantify Potion' }, table, 'Martlock', 1);
  assert.equal(cost.slots[0].qty, 10);
  assert.equal(cost.slots[0].choice.unit, 120);
  assert.equal(cost.total, 1200);
});
