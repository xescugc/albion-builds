(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./items'), require('./spells'), require('./prices'));
  else root.Loadout = factory(root.Items, root.Spells, root.Prices);
})(typeof self !== 'undefined' ? self : this, function (Items, Spells, Prices) {
  'use strict';

  // The JSON the game's Loadouts window (L) accepts when pasted, as AlbionZVZ exports it:
  // {version: 1, name, equipment: [{item, quality, activeSpells, passiveSpells} | {item, stack}], inventory}.
  const GEAR = ['weapon', 'offhand', 'head', 'chest', 'shoes', 'cape', 'bag'];
  const STACK = { food: 3, potion: Prices.QTY.potion };
  const BOTTLES = 10;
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

  // chosen: {slot: id} versions picked (e.g. the cheapest); opts: {quality, level, bottles, hammer, swiftclaw}.
  function build(row, chosen, opts) {
    const sheetTier = Prices.SHEET_TIER_CONTENT.includes(row.content);
    const equipment = [];
    const inventory = [];
    GEAR.forEach((k) => {
      if (!row[k]) return;
      const id = chosen[k] || Prices.variants(row[k], Prices.level(row[k], sheetTier, opts.level))[0] || Items.id(row[k]);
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

  // Plain text to paste anywhere (a video description, a chat): one line per item and the item's
  // abilities on the line below. lang: 'en', 'es' or 'both' (English, Spanish in brackets; the default).
  const TEXT_SLOTS = [['weapon', 'Weapon', 'Arma'], ['offhand', 'Off-hand', 'Mano izquierda'], ['head', 'Head', 'Casco'],
    ['chest', 'Armor', 'Armadura'], ['shoes', 'Shoes', 'Botas'], ['cape', 'Cape', 'Capa'], ['mount', 'Mount', 'Montura'],
    ['food', 'Food', 'Comida'], ['potion', 'Potion', 'Poción']];
  const PASSIVE = { p: ['Passive', 'Pasiva'], p2: ['Passive 2', 'Pasiva 2'] };
  const TEXT_SPELLS = { weapon: ['q', 'w', 'e', 'p'], head: ['a', 'p'], chest: ['a', 'p', 'p2'], shoes: ['a', 'p'] };
  const ACTIVE = { head: 'D', chest: 'R', shoes: 'F' };

  function named(en, es, lang) {
    if (lang === 'en' || !es) return en;
    if (lang === 'es') return es;
    return es === en ? en : en + ' (' + es + ')';
  }

  // "T7 Pork Omelette .1" -> "T7.1 Pork Omelette", in the chosen language.
  function itemName(name, lang) {
    const p = Items.parse(name);
    const tier = p.tier ? 'T' + p.tier + (p.enchant ? '.' + p.enchant : '') + ' ' : '';
    return tier + named(p.base || name, Items.es(name), lang);
  }

  function abilityLine(row, k, lang) {
    const conf = (row.abilities || {})[k] || {};
    const sug = (row.suggest || {})[k] || {};
    const parts = (TEXT_SPELLS[k] || []).map((key) => {
      let ids;
      if (key === 'e') ids = [Spells.weaponE(Items.id(row[k]))];
      else if (conf[key]) ids = [conf[key], conf[key + '_or'], conf[key + '_or2']];
      else ids = [sug[key]];
      const names = ids.filter(Boolean).map((id) => named(Spells.en(id) || id, Spells.es(id), lang));
      const label = PASSIVE[key] ? PASSIVE[key][lang === 'es' ? 1 : 0] : key === 'a' ? ACTIVE[k] : key.toUpperCase();
      return names.length ? label + ': ' + names.join(' / ') : null;
    }).filter(Boolean);
    return parts.length ? '  ' + parts.join(' · ') : null;
  }

  function text(row, lang) {
    lang = lang || 'both';
    const lines = ['Build: ' + (row.role || '')];
    TEXT_SLOTS.forEach(([k, en, es]) => {
      if (!row[k]) return;
      lines.push((lang === 'es' ? es : en) + ': ' + itemName(row[k], lang));
      const a = abilityLine(row, k, lang);
      if (a) lines.push(a);
    });
    return lines.join('\n');
  }

  return { defaults: defaults, build: build, text: text, BOTTLES: BOTTLES };
});
