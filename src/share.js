(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./builds'), require('./items'), require('./router'));
  else root.Share = factory(root.Builds, root.Items, root.Router);
})(typeof self !== 'undefined' ? self : this, function (Builds, Items, Router) {
  'use strict';

  // Link previews (Discord, WhatsApp…). Crawlers never see the "#/…" part of a link and run no
  // JavaScript, so every shareable screen gets a small static page s/<name>.html carrying its
  // preview tags; it sends visitors on to the real screen. The page itself keeps the address bar
  // on that preview page (see app.js), so a copied link previews the screen it shows.
  const DIR = 's/';
  const ACCENT = '#e8743b';
  const ARMOR = ['head', 'chest', 'shoes', 'cape', 'offhand'];

  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Preview page name for a route, or null when the screen has none (home uses index.html).
  function name(route) {
    switch (route.view) {
      case 'build': return 'b-' + slug(route.compId) + '-' + route.index;
      case 'comp': return 'c-' + slug(route.compId);
      case 'activity': return 'a-' + slug(route.content);
      case 'tree': return 't-' + slug(route.tree);
      default: return null;
    }
  }

  const label = (map, k) => map[k] || k;
  const count = (list) => {
    const out = new Map();
    list.forEach((x) => out.set(x, (out.get(x) || 0) + 1));
    return [...out].sort((a, b) => b[1] - a[1]);
  };

  function pages(data) {
    const rows = Builds.flatten(data);
    const out = [];
    const page = (route, title, description, image, color, card) => out.push({
      name: name(route), hash: Router.format(route), title: title, description: description,
      image: card ? null : image, color: color || ACCENT, card: card || null,
    });
    data.comps.forEach((c) => {
      const crows = rows.filter((r) => r.compId === c.id);
      crows.forEach((r) => {
        const gear = ARMOR.map((k) => r[k] && (Items.es(r[k]) || r[k])).filter(Boolean);
        page({ view: 'build', compId: c.id, index: r.index },
          [r.role, label(Builds.CATEGORY_ES, r.category), label(Builds.TREE_ES, r.tree)].join(' · '),
          (r.es || r.en || '') + (r.en && r.es && r.en !== r.es ? ' (' + r.en + ')' : '') +
            (gear.length ? ' · ' + gear.join(', ') : '') + ' · ' + c.name + ' (' + label(Builds.CONTENT_ES, c.content) + ')',
          null, Builds.CATEGORY_COLOR[r.category], buildCard(r, c));
      });
      const roles = count(crows.map((r) => label(Builds.CATEGORY_ES, r.category))).map(([k, n]) => k + ' ×' + n);
      const top = Builds.compWeapons(rows, c.id);
      page({ view: 'comp', compId: c.id }, c.name + ' · ' + label(Builds.CONTENT_ES, c.content),
        crows.length + ' builds: ' + roles.join(', ') + '. Armas: ' + top.slice(0, 6).map((w) => w.es || w.en).join(', ') + '.',
        null, null, compCard(c, crows));
    });
    [...new Set(data.comps.map((c) => c.content))].forEach((content) => {
      const cs = data.comps.filter((c) => c.content === content);
      const n = rows.filter((r) => r.content === content).length;
      const arows = rows.filter((r) => r.content === content);
      page({ view: 'activity', content: content }, label(Builds.CONTENT_ES, content) + ' · Albion Builds',
        cs.length + (cs.length === 1 ? ' compo, ' : ' compos, ') + n + ' builds: ' + cs.map((c) => c.name).join(', ') + '.',
        null, null, gridCard(label(Builds.CONTENT_ES, content), cs.length + (cs.length === 1 ? ' compo · ' : ' compos · ') + n + ' builds',
          roleLegend(arows), weaponCells(arows)));
    });
    [...new Set(rows.map((r) => r.tree).filter((t) => t && t !== '?'))].forEach((tree) => {
      const trows = rows.filter((r) => r.tree === tree);
      const weapons = count(trows.map((r) => r.es || r.en)).map(([w]) => w);
      page({ view: 'tree', tree: tree }, label(Builds.TREE_ES, tree) + ' · Albion Builds',
        trows.length + ' builds de ' + label(Builds.TREE_ES, tree) + ': ' + weapons.slice(0, 8).join(', ') + '.',
        null, null, gridCard(label(Builds.TREE_ES, tree), trows.length + ' builds en ' +
          new Set(trows.map((r) => r.compId)).size + ' compos', roleLegend(trows), weaponCells(trows)));
    });
    return out;
  }

  // ---- cards: the drawn preview picture of a build or a comp --------------------------------
  // A card is a list of absolutely placed pieces that tools/card.html draws and tools/gen-cards.js
  // saves as s/img/<name>.jpg: {box} empty slot, {src} icon, {bar} colour strip, {text} label.
  // x/y/s/w/h in pixels; text y is the top of the line.
  const W = 800, M = 32;
  const MUTED = '#9aa0a6', TEXT = '#e6e6e6';
  const GEAR = ['weapon', 'offhand', 'head', 'chest', 'shoes', 'cape'];
  const EXTRA = ['food', 'potion', 'mount'];
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  function buildCard(r, c) {
    const color = Builds.CATEGORY_COLOR[r.category] || ACCENT;
    const items = [
      { bar: true, x: 0, y: 0, w: W, h: 8, color: color },
      { text: cut(r.role, 30), x: M, y: 28, size: 40, bold: true, color: TEXT, w: W - 2 * M },
      { text: [label(Builds.CATEGORY_ES, r.category), label(Builds.TREE_ES, r.tree), label(Builds.CONTENT_ES, c.content)].join(' · '),
        x: M, y: 82, size: 22, color: color, w: W - 2 * M },
    ];
    const slot = (name, x, y, s) => {
      items.push({ box: true, x: x, y: y, s: s });
      const src = name && Items.icon(name, 128);
      if (src) items.push({ src: src, x: x, y: y, s: s });
    };
    GEAR.forEach((k, i) => slot(r[k], M + i * 124, 132, 112));
    EXTRA.forEach((k, i) => slot(r[k], M + i * 112, 262, 100));
    items.push({ text: cut(c.name, 40), x: M + 3 * 112 + 16, y: 300, size: 20, color: MUTED, w: W - 2 * M - 3 * 112 - 16 });
    return { w: W, h: 420, items: items };
  }

  // A title, a colour legend and a grid of icons with captions; the picture grows with the grid
  // (up to MAX_CELLS) but stays wide enough for Discord to show it large.
  // cells: [{name (item) | src, cap, color}]
  const MAX_CELLS = 36;
  function gridCard(title, sub, legend, cells) {
    const items = [
      { bar: true, x: 0, y: 0, w: W, h: 8, color: ACCENT },
      { text: cut(title, 34), x: M, y: 26, size: 34, bold: true, color: TEXT, w: W - 2 * M },
      { text: sub, x: M, y: 74, size: 20, color: MUTED, w: W - 2 * M },
    ];
    let lx = M, ly = 110;
    legend.forEach((l) => {
      const w = Math.ceil(l.text.length * 11.5) + 8; // DejaVu Sans Bold at 18px ≈ 11.5px a character
      if (lx + w > W - M) { lx = M; ly += 28; }
      items.push({ text: l.text, x: lx, y: ly, size: 18, bold: true, color: l.color, w: w });
      lx += w + 18;
    });
    const S = 72, STEP = 82, PER = Math.floor((W - 2 * M - S) / STEP) + 1, ROW = S + 26;
    const top = legend.length ? ly + 40 : 116;
    const shown = cells.length > MAX_CELLS ? cells.slice(0, MAX_CELLS - 1) : cells;
    shown.forEach((cell, i) => {
      const x = M + (i % PER) * STEP, y = top + Math.floor(i / PER) * ROW;
      items.push({ box: true, x: x, y: y, s: S, color: cell.color || ACCENT });
      const src = cell.src || (cell.name && Items.icon(cell.name, 128));
      if (src) items.push({ src: src, x: x, y: y, s: S });
      items.push({ text: cut(cell.cap, 10), x: x - 4, y: y + S + 3, size: 11, color: MUTED, w: S + 8, center: true });
    });
    const n = shown.length + (shown.length < cells.length ? 1 : 0);
    if (shown.length < cells.length) {
      const i = shown.length, x = M + (i % PER) * STEP, y = top + Math.floor(i / PER) * ROW;
      items.push({ text: '+' + (cells.length - shown.length), x: x, y: y + 22, size: 24, bold: true, color: MUTED, w: S, center: true });
    }
    return { w: W, h: top + Math.ceil(n / PER) * ROW + 10, items: items };
  }

  const catColor = (cat) => Builds.CATEGORY_COLOR[cat] || ACCENT;
  const byRole = (rs) => Builds.CATEGORY_ORDER.flatMap((cat) => rs.filter((r) => r.category === cat));
  const roleLegend = (rs) => Builds.CATEGORY_ORDER.map((cat) => [cat, rs.filter((r) => r.category === cat).length])
    .filter(([, n]) => n).map(([cat, n]) => ({ text: label(Builds.CATEGORY_ES, cat) + ' · ' + n, color: catColor(cat) }));
  // One cell per distinct weapon, in role order, captioned with its Spanish name.
  const weaponCells = (rs) => {
    const seen = new Set();
    return byRole(rs).filter((r) => r.weapon && !seen.has(r.es || r.en) && seen.add(r.es || r.en))
      .map((r) => ({ name: r.weapon, cap: r.es || r.en || '', color: catColor(r.category) }));
  };

  // Every build's weapon (or mount) in role order, framed in the role's colour.
  function compCard(c, crows) {
    return gridCard(c.name, label(Builds.CONTENT_ES, c.content) + ' · ' + crows.length + ' builds', roleLegend(crows),
      byRole(crows).map((r) => ({ name: r.weapon || r.mount, cap: r.role, color: catColor(r.category) })));
  }

  // The site's own preview (index.html): one icon per activity.
  function homeCard(data) {
    const rows = Builds.flatten(data);
    const present = Object.keys(Builds.CONTENT_ES).filter((k) => data.comps.some((c) => c.content === k));
    data.comps.forEach((c) => { if (!present.includes(c.content)) present.push(c.content); });
    return gridCard('Albion Builds · Muspelmheim', data.comps.length + ' compos · ' + rows.length + ' builds · servidor Europa', [],
      present.map((k) => {
        const first = rows.find((r) => r.content === k && r.weapon);
        return { src: Builds.ACTIVITY_ICON[k] ? 'https://render.albiononline.com/v1/item/' + Builds.ACTIVITY_ICON[k] + '.png?size=128' : null,
          name: first && first.weapon, cap: label(Builds.CONTENT_ES, k) };
      }));
  }

  // Short content hash: names the picture version (s/img/cards.json) and busts Discord's cache.
  function cardHash(card) {
    const str = JSON.stringify(card);
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  // The static preview page. site: absolute URL of the site root, ending in "/".
  function html(p, site) {
    const meta = (prop, value, attr) => '<meta ' + (attr || 'property') + '="' + prop + '" content="' + esc(value) + '">\n';
    return '<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n' +
      '<title>' + esc(p.title) + '</title>\n' +
      meta('og:site_name', 'Albion Builds · Muspelmheim') +
      meta('og:type', 'website') +
      meta('og:title', p.title) +
      meta('og:description', p.description) +
      meta('description', p.description, 'name') +
      meta('og:url', site + DIR + p.name + '.html') +
      (p.card ? meta('og:image', site + DIR + 'img/' + p.name + '.jpg?v=' + cardHash(p.card)) +
        meta('og:image:width', p.card.w) + meta('og:image:height', p.card.h) : '') +
      (p.image ? meta('og:image', p.image) : '') +
      meta('twitter:card', p.card ? 'summary_large_image' : 'summary', 'name') +
      meta('theme-color', p.color, 'name') +
      // A visitor goes on to the screen; a hash already on the link (copied from the page) wins.
      '<script>location.replace(\'../\' + (location.hash || \'' + p.hash.replace(/[\\']/g, '\\$&') + '\'));</script>\n' +
      '<noscript><meta http-equiv="refresh" content="0; url=../' + esc(p.hash) + '"></noscript>\n' +
      '</head>\n<body>\n<p><a href="../' + esc(p.hash) + '">' + esc(p.title) + '</a></p>\n</body>\n</html>\n';
  }

  return { name: name, pages: pages, html: html, homeCard: homeCard, cardHash: cardHash, DIR: DIR };
});
