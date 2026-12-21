(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./items'));
  else root.Prices = factory(root.Items);
})(typeof self !== 'undefined' ? self : this, function (Items) {
  'use strict';

  // Market prices from the Albion Online Data Project (EU). Gear can be bought at any tier with the
  // same tier + enchant sum (T9 = 8.1 = 7.2 = 6.3 = 5.4), so each gear slot has several versions.
  const CITIES = ['Martlock', 'Bridgewatch', 'Lymhurst', 'Fort Sterling', 'Thetford', 'Caerleon', 'Brecilien'];
  const GEAR = ['weapon', 'offhand', 'head', 'chest', 'shoes', 'cape', 'bag'];
  const AS_STORED = ['food', 'potion', 'mount'];
  // How many of a consumable a build carries; its price counts that many.
  const QTY = { potion: 10 };
  const EXTRAS = { bottles: 'UNIQUE_GVGTOKEN_GENERIC', mount: 'T5_MOUNT_COUGAR_KEEPER', hammer: 'T6_2H_TOOL_SIEGEHAMMER' };
  // Only ZvZ sheets set a minimum tier; every other build is priced at T8 equivalent.
  const SHEET_TIER_CONTENT = ['zvz'];
  const DEFAULT_LEVEL = 8;
  const MAX_ENCHANT = 4;
  // Tier equivalents a player can pick for builds whose sheet gives none: 6.0 to 8.3.
  const LEVELS = [6, 7, 8, 9, 10, 11];

  // Tier + enchant the sheet asks for; the chosen level (default 8) when its tier is not used.
  function level(name, sheetTier, chosen) {
    if (!sheetTier) return chosen || DEFAULT_LEVEL;
    const p = Items.parse(name);
    return p.tier === null ? null : p.tier + p.enchant;
  }

  // Every id at that level, highest tier first.
  function variants(name, lvl) {
    const r = name && lvl ? Items.ref(name) : null;
    if (!r) return [];
    return r.tiers.slice().sort((a, b) => b - a)
      .filter((t) => lvl - t >= 0 && lvl - t <= MAX_ENCHANT)
      .map((t) => 'T' + t + '_' + r.suffix + (lvl - t ? '@' + (lvl - t) : ''));
  }

  // The ids a build's prices need: the sheet's level, or every level that can be chosen.
  function buildIds(row) {
    const sheetTier = SHEET_TIER_CONTENT.includes(row.content);
    const out = [];
    GEAR.forEach((k) => {
      if (!row[k]) return;
      (sheetTier ? [level(row[k], true)] : LEVELS).forEach((l) => variants(row[k], l).forEach((id) => out.push(id)));
    });
    AS_STORED.forEach((k) => { const id = row[k] && Items.id(row[k]); if (id) out.push(id); });
    return out;
  }

  // Groups of ids whose comma-joined length stays within maxLen (URL length).
  function chunk(ids, maxLen) {
    const out = [];
    let cur = [];
    let len = 0;
    ids.forEach((id) => {
      const add = (cur.length ? 1 : 0) + id.length;
      if (cur.length && len + add > maxLen) { out.push(cur); cur = []; len = 0; }
      len += (cur.length ? 1 : 0) + id.length;
      cur.push(id);
    });
    if (cur.length) out.push(cur);
    return out;
  }

  // API rows -> {id: {city: [q1..q5]}} with the lowest sell price seen within maxAgeDays (0 = none).
  function reduce(rows, now, maxAgeDays) {
    const oldest = now.getTime() - maxAgeDays * 864e5;
    const out = {};
    rows.forEach((r) => {
      if (!r.sell_price_min || !CITIES.includes(r.city) || r.quality < 1 || r.quality > 5) return;
      if (Date.parse(r.sell_price_min_date + 'Z') < oldest) return;
      const item = out[r.item_id] || (out[r.item_id] = {});
      const q = item[r.city] || (item[r.city] = [0, 0, 0, 0, 0]);
      const i = r.quality - 1;
      if (!q[i] || r.sell_price_min < q[i]) q[i] = r.sell_price_min;
    });
    return out;
  }

  // History rows -> {id: {city: [price q1..q5, age q1..q5]}}: average sale price (weighted by items
  // sold) over the `week` days up to the latest sale within the last `windowDays` days (0 = no sales),
  // and how many days ago that latest sale was.
  function history(rows, now, windowDays, week) {
    const oldest = now.getTime() - windowDays * 864e5;
    const out = {};
    rows.forEach((r) => {
      if (!CITIES.includes(r.location) || r.quality < 1 || r.quality > 5) return;
      const pts = (r.data || []).map((p) => ({ t: Date.parse(p.timestamp + 'Z'), n: p.item_count, v: p.avg_price }))
        .filter((p) => p.t >= oldest && p.n > 0 && p.v > 0);
      if (!pts.length) return;
      const last = Math.max.apply(null, pts.map((p) => p.t));
      const recent = pts.filter((p) => p.t > last - week * 864e5);
      const n = recent.reduce((a, p) => a + p.n, 0);
      const avg = Math.round(recent.reduce((a, p) => a + p.n * p.v, 0) / n);
      const item = out[r.item_id] || (out[r.item_id] = {});
      const city = item[r.location] || (item[r.location] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      city[r.quality - 1] = avg;
      city[r.quality + 4] = Math.floor((now.getTime() - last) / 864e5);
    });
    return out;
  }

  // What one id costs in one city at minQ quality or better: the recent average sale price if there
  // were sales, else the cheapest current listing. {price, source: 'sold'|'listed', age (days)} or null.
  function estimate(table, id, city, minQ) {
    const best = (arr, ages) => {
      let out = null;
      for (let q = minQ; q <= 5; q++) {
        const p = arr ? arr[q - 1] : 0;
        if (p > 0 && (!out || p < out.price)) out = { price: p, age: ages ? arr[q + 4] : 0 };
      }
      return out;
    };
    const sold = best(((table.sold || {})[id] || {})[city], true);
    if (sold) return { price: sold.price, source: 'sold', age: sold.age };
    const listed = best(((table.items || {})[id] || {})[city], false);
    return listed ? { price: listed.price, source: 'listed', age: 0 } : null;
  }

  // The cheapest of several equivalent ids in the city; if none has a price there, the cheapest
  // in any other city. {id, price, source, age, city} or null.
  function cheapest(table, ids, city, minQ) {
    const pick = (cities) => {
      let out = null;
      cities.forEach((c) => ids.forEach((id) => {
        const e = estimate(table, id, c, minQ);
        if (e && (!out || e.price < out.price)) out = { id: id, price: e.price, source: e.source, age: e.age, city: c };
      }));
      return out;
    };
    return pick([city]) || pick(CITIES.filter((c) => c !== city));
  }

  // Every slot of a build at its cheapest version. Food, potions and mounts have no quality.
  function buildCost(row, table, city, minQ, lvl) {
    const sheetTier = SHEET_TIER_CONTENT.includes(row.content);
    const slots = [];
    GEAR.forEach((k) => {
      const ids = row[k] ? variants(row[k], level(row[k], sheetTier, lvl)) : [];
      if (ids.length) slots.push({ slot: k, ids: ids, choice: cheapest(table, ids, city, minQ) });
    });
    AS_STORED.forEach((k) => {
      const id = row[k] && Items.id(row[k]);
      if (!id) return;
      const qty = QTY[k] || 1;
      const ch = cheapest(table, [id], city, 1);
      slots.push({ slot: k, ids: [id], qty: qty, choice: ch && Object.assign({}, ch, { unit: ch.price, price: ch.price * qty }) });
    });
    return {
      slots: slots,
      total: slots.reduce((a, s) => a + (s.choice ? s.choice.price : 0), 0),
      missing: slots.filter((s) => !s.choice).length,
    };
  }

  // 950 -> "950", 41234 -> "41k", 1234567 -> "1,23M".
  function short(n) {
    if (n >= 1e6) return String(Number((n / 1e6).toPrecision(3))).replace('.', ',') + 'M';
    if (n >= 1e3) return Math.round(n / 1e3) + 'k';
    return String(n);
  }

  // "T7_HEAD_CLOTH_HELL@1" -> "7.1"; "" for ids without a tier.
  function version(id) {
    const m = /^T(\d)_[^@]*(?:@(\d))?$/.exec(id || '');
    return m ? m[1] + '.' + (m[2] || '0') : '';
  }

  const QUALITIES = ['Normal', 'Bueno', 'Notable', 'Sobresaliente', 'Obra maestra'];

  // Totals -> 0 (cheapest third), 1 (middle) or 2 (most expensive third), by rank so one huge price
  // (a mammoth) does not make everything else look cheap. Equal totals share a band.
  function bands(totals) {
    const sorted = totals.slice().sort((a, b) => a - b);
    return totals.map((t) => Math.floor(sorted.indexOf(t) * 3 / totals.length));
  }

  return {
    bands: bands,
    version: version, QUALITIES: QUALITIES,
    estimate: estimate, cheapest: cheapest, buildCost: buildCost, short: short,
    history: history,
    CITIES: CITIES, EXTRAS: EXTRAS, QTY: QTY, SHEET_TIER_CONTENT: SHEET_TIER_CONTENT, LEVELS: LEVELS, DEFAULT_LEVEL: DEFAULT_LEVEL,
    level: level, variants: variants, buildIds: buildIds, chunk: chunk, reduce: reduce,
  };
});
