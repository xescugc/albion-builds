(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Tips = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // In-game style tooltips from data/spell-text.json (tools/gen-spells.py): the game's own text,
  // with numbers for an item of a given item power and no spec.

  // Item power of the item a build shows: its T8.0 power, +100 per level above it, + quality.
  function itemPower(ip8, level, quality, consts) {
    return ip8 + (level - 8) * 100 + (consts.quality[(quality || 1) - 1] || 0);
  }

  // 10.5 -> "10,5"; at most 2 decimals, trailing zeros dropped.
  function num(v) {
    return String(Math.round(v * 100) / 100).replace('.', ',');
  }

  // Durations as the game writes them: "1,5s", "45s", "1m 57s", "30m 00s".
  function time(s) {
    if (s < 60) return num(s) + 's';
    const m = Math.floor(s / 60);
    const r = Math.round(s - m * 60);
    return m + 'm ' + (r < 10 ? '0' : '') + r + 's';
  }

  // "[dmg]49 de daño[/dmg] x" -> [{text: '49 de daño', cls: 'dmg'}, {text: ' x', cls: null}].
  const TAGS = ['dmg', 'heal', 'cc', 'buff', 'other'];
  function tags(textIn) {
    const out = [];
    const re = /\[([a-z]+)\]([\s\S]*?)\[\/\1\]/g;
    let last = 0;
    let m;
    while ((m = re.exec(textIn))) {
      if (m.index > last) out.push({ text: textIn.slice(last, m.index), cls: null });
      out.push({ text: m[2], cls: TAGS.includes(m[1]) ? m[1] : null });
      last = re.lastIndex;
    }
    if (last < textIn.length) out.push({ text: textIn.slice(last), cls: null });
    return out;
  }

  // ctx: {item: key of data.items or null, level, quality}. Null when the spell is unknown.
  function render(data, id, ctx) {
    const s = data && data.spells && data.spells[id];
    if (!s) return null;
    ctx = ctx || {};
    const c = data.consts;
    const it = ctx.item && data.items[ctx.item];
    const ip = it ? itemPower(it.ip8, ctx.level || 8, ctx.quality, c) : null;
    const f = it ? Math.pow(c.prog[it.slot] || c.prog.head, ip / 100) : null;
    const fe = it ? Math.pow(c.energy, ip / 100) : null;

    const fmt = (x) => {
      if (!x || x.v === null || x.v === undefined) return '—';
      if (x.k && f) {
        if (x.k === 'dmg') return String(Math.round(x.v * f));
        if (x.k === 'heal') return String(Math.round(x.v * Math.pow(f, c.heal)));
        if (x.k === 'shield') return '≈' + Math.round(x.v * f);
      }
      if (x.u === '%') return num(x.v) + '%';
      if (x.u === 's') return time(x.v);
      if (x.u === 'm') return num(x.v) + 'm';
      return num(x.v);
    };

    const st = s.stats;
    const energy = st.rel ? num(st.energy * 100) + '%' : fe ? String(Math.round(st.energy * fe)) : num(st.energy);
    const rows = {
      energy: ['Coste de energía', energy], cast: ['Lanzamiento', time(st.cast)],
      range: ['Alcance', num(st.range) + 'm'], cd: ['Tiempo de espera', time(st.cd)],
    };
    // Passives have no cost, cast, range or cooldown, and the game shows no stat block for them.
    const passive = s.kind === 'ability' && !st.energy && !st.cast && !st.range && !st.cd;
    const order = s.kind === 'food' ? ['cd'] : s.kind === 'potion' ? ['range', 'cd'] : passive ? [] : ['energy', 'cast', 'range', 'cd'];

    const scales = s.kind === 'ability' && (s.vals.some((x) => x.k) || (st.energy && !st.rel));
    const sub = !scales ? null : ip !== null ? 'a ' + Math.round(ip) + ' de poder, sin maestría' : 'valores base';

    const desc = (s.desc[0] || '').replace(/\{(\d+|x)\}/g, (_, n) => (n === 'x' ? '—' : fmt(s.vals[Number(n)])));
    return {
      name: s.name[0], en: s.name[1], sub: sub,
      stats: order.map((k) => rows[k]),
      lines: desc.split('\n').map(tags),
    };
  }

  return { itemPower: itemPower, num: num, time: time, tags: tags, render: render };
});
