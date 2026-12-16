(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./items'), require('./spells'), require('./prices'));
  else root.Loadout = factory(root.Items, root.Spells, root.Prices);
})(typeof self !== 'undefined' ? self : this, function (Items, Spells, Prices) {
  'use strict';

  // The JSON the game's Loadouts window (L) accepts when pasted, as AlbionZVZ exports it:
  // {version: 1, name, equipment: [{item, quality, activeSpells, passiveSpells} | {item, stack}], inventory}.
  const GEAR = ['weapon', 'offhand', 'head', 'chest', 'shoes', 'cape', 'bag'];
  const STACK = { food: 3, potion: 5 };
  const BOTTLES = 2; // one to overcharge, one to extend it
  const NAME_MAX = 40;

  // Inventory extras ticked by default: ZvZ gets overcharge bottles and a Swiftclaw, tanks a siege hammer.
  function defaults(row) {
    const zvz = row.content === 'zvz';
    return { bottles: zvz, hammer: row.category === 'tank', swiftclaw: zvz };
  }

  // An item's picks in game order: confirmed first, else the suggestion; alternatives ("_or") left out.
  function spells(row, k, itemId) {
    const pick = (key) => ((row.abilities || {})[k] || {})[key] || ((row.suggest || {})[k] || {})[key];
    const active = (k === 'weapon' ? ['q', 'w'] : ['a']).map(pick);
    if (k === 'weapon') active.push(Spells.weaponE(itemId));
    const out = {};
    const a = active.filter(Boolean);
    const p = ['p', 'p2'].map(pick).filter(Boolean);
    if (a.length) out.activeSpells = a;
    if (p.length) out.passiveSpells = p;
    return out;
  }

  // chosen: {slot: id} versions picked (e.g. the cheapest); opts: {quality, bottles, hammer, swiftclaw}.
  function build(row, chosen, opts) {
    const sheetTier = Prices.SHEET_TIER_CONTENT.includes(row.content);
    const equipment = [];
    const inventory = [];
    GEAR.forEach((k) => {
      if (!row[k]) return;
      const id = chosen[k] || Prices.variants(row[k], Prices.level(row[k], sheetTier))[0] || Items.id(row[k]);
      if (id) equipment.push(Object.assign({ item: id, quality: opts.quality }, spells(row, k, id)));
    });
    const mount = row.mount && Items.id(row.mount);
    if (mount) equipment.push({ item: mount, quality: 1 });
    ['food', 'potion'].forEach((k) => {
      const id = row[k] && Items.id(row[k]);
      if (id) equipment.push({ item: id, stack: STACK[k] });
    });
    if (opts.swiftclaw) (mount ? inventory : equipment).push({ item: Prices.EXTRAS.mount, quality: 1 });
    if (opts.bottles) inventory.push({ item: Prices.EXTRAS.bottles, stack: BOTTLES });
    if (opts.hammer) inventory.push({ item: Prices.EXTRAS.hammer, quality: 1 });
    // The mount goes before food and potions, as the game lists them.
    const order = (e) => (e.stack ? 2 : /_MOUNT_/.test(e.item) ? 1 : 0);
    equipment.sort((x, y) => order(x) - order(y));
    const out = { version: 1, name: String(row.role || 'Build').slice(0, NAME_MAX), equipment: equipment };
    if (inventory.length) out.inventory = inventory;
    return out;
  }

  return { defaults: defaults, build: build, BOTTLES: BOTTLES };
});
