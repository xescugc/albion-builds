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
  const EXTRAS = { bottles: 'UNIQUE_GVGTOKEN_GENERIC', mount: 'T5_MOUNT_COUGAR_KEEPER', hammer: 'T6_2H_TOOL_SIEGEHAMMER' };
  // Only ZvZ sheets set a minimum tier; every other build is priced at T8 equivalent.
  const SHEET_TIER_CONTENT = ['zvz'];
  const DEFAULT_LEVEL = 8;
  const MAX_ENCHANT = 4;

  // Tier + enchant the sheet asks for; DEFAULT_LEVEL when its tier is not used.
  function level(name, sheetTier) {
    if (!sheetTier) return DEFAULT_LEVEL;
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

  // The ids a build's default prices need.
  function buildIds(row) {
    const sheetTier = SHEET_TIER_CONTENT.includes(row.content);
    const out = [];
    GEAR.forEach((k) => { if (row[k]) variants(row[k], level(row[k], sheetTier)).forEach((id) => out.push(id)); });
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

  return {
    history: history,
    CITIES: CITIES, EXTRAS: EXTRAS, SHEET_TIER_CONTENT: SHEET_TIER_CONTENT,
    level: level, variants: variants, buildIds: buildIds, chunk: chunk, reduce: reduce,
  };
});
