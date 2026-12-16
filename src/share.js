(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./builds'), require('./items'), require('./router'), require('./spells'), require('./weapons'));
  } else root.Share = factory(root.Builds, root.Items, root.Router, root.Spells, root.Weapons);
})(typeof self !== 'undefined' ? self : this, function (Builds, Items, Router, Spells, Weapons) {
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

  // The build page's view: the gear in the game's equipment layout, consumables under it, and
  // one line of abilities per item on the right (confirmed, suggested "SUG" or unknown "?").
  const AREAS = { bag: [0, 0], head: [1, 0], cape: [2, 0], weapon: [0, 1], chest: [1, 1], offhand: [2, 1], shoes: [1, 2] };
  const CONSUMABLES = ['potion', 'food', 'mount'];
  const ABILITY_ITEMS = ['weapon', 'head', 'chest', 'shoes'];
  const ACTIVE_KEY = { head: 'D', chest: 'R', shoes: 'F' };
  const KEY = { q: 'Q', w: 'W', e: 'E' };
  const RANK = ['q', 'w', 'e', 'a', 'p', 'p2'];
  const SUG = '#eab308';

  // Per item: its ability slots in game order with what we know (alternatives "_or" left out).
  function abilityLines(r) {
    const ab = Object.assign({}, r.abilities || {});
    const e = r.weapon && Spells.weaponE(Items.id(r.weapon));
    if (e) ab.weapon = Object.assign({}, ab.weapon || {}, { e: e });
    return ABILITY_ITEMS.filter((k) => r[k] && Spells.slots(k, Items.id(r[k])).length).map((k) => {
      const have = ab[k] || {}, sug = (r.suggest || {})[k] || {};
      const keys = Spells.slots(k, Items.id(r[k])).slice().sort((x, y) => RANK.indexOf(x) - RANK.indexOf(y));
      return { item: r[k], cells: keys.map((key) => ({
        id: have[key] || sug[key] || null, sug: !have[key] && !!sug[key],
        letter: key === 'a' ? ACTIVE_KEY[k] : KEY[key] || null,
      })) };
    });
  }

  function buildCard(r, c) {
    const color = Builds.CATEGORY_COLOR[r.category] || ACCENT;
    const items = [
      { bar: true, x: 0, y: 0, w: W, h: 8, color: color },
      { text: cut(r.role, 30), x: M, y: 24, size: 38, bold: true, color: TEXT, w: W - 2 * M },
      { text: [label(Builds.CATEGORY_ES, r.category), label(Builds.TREE_ES, r.tree), label(Builds.CONTENT_ES, c.content)].join(' · '),
        x: M, y: 74, size: 20, color: color, w: W - 2 * M },
      { text: cut(c.name, 60), x: M, y: 104, size: 16, color: MUTED, w: W - 2 * M },
    ];
    const GY = 146, CS = 88, STEP = 96;
    const twoHanded = r.weapon && !r.offhand && (Weapons.find(r.weapon) || {}).hands === 2;
    Object.keys(AREAS).forEach((k) => {
      const x = M + AREAS[k][0] * STEP, y = GY + AREAS[k][1] * STEP;
      items.push({ box: true, x: x, y: y, s: CS });
      const src = r[k] && Items.icon(r[k], 128);
      if (src) items.push({ src: src, x: x, y: y, s: CS });
      else if (k === 'offhand' && twoHanded) items.push({ src: Items.icon(r.weapon, 128), x: x, y: y, s: CS, dim: true });
    });
    let bottom = GY + 3 * STEP;
    CONSUMABLES.map((k) => r[k] && Items.icon(r[k], 128)).filter(Boolean).forEach((src, i) => {
      const x = M + i * 80, y = GY + 3 * STEP + 8;
      items.push({ box: true, x: x, y: y, s: 72 }, { src: src, x: x, y: y, s: 72 });
      bottom = y + 72;
    });
    const AX = M + 3 * STEP + 48, IS = 64, AS = 60, ASTEP = 70, LSTEP = 78;
    abilityLines(r).forEach((line, li) => {
      const y = GY + li * LSTEP;
      items.push({ box: true, x: AX, y: y, s: IS }, { src: Items.icon(line.item, 128), x: AX, y: y, s: IS });
      items.push({ text: '›', x: AX + IS + 4, y: y + 14, size: 26, color: MUTED, w: 20 });
      line.cells.forEach((cell, i) => {
        const x = AX + IS + 30 + i * ASTEP, top = y + (IS - AS) / 2;
        const src = cell.id && Spells.icon(cell.id, 128);
        if (src) items.push({ src: src, x: x, y: top, s: AS });
        else items.push({ ring: true, x: x, y: top, s: AS, color: '#3a3f48' }, { text: '?', x: x, y: top + 12, size: 28, bold: true, color: MUTED, w: AS, center: true });
        if (cell.sug) items.push({ ring: true, dashed: true, x: x - 3, y: top - 3, s: AS + 6, color: SUG },
          { text: 'SUG', x: x + AS / 2 - 16, y: top - 9, size: 10, bold: true, color: '#1a1205', bg: SUG, w: 32, center: true });
        if (cell.letter) items.push({ text: cell.letter, x: x + AS - 12, y: top + AS - 14, size: 12, bold: true, color: ACCENT, w: 14 });
      });
      bottom = Math.max(bottom, y + IS);
    });
    return { w: W, h: bottom + 24, items: items };
  }

  // A title, a colour legend and a grid of icons with captions; the picture grows with the grid
  // (up to MAX_CELLS, except a comp: every build) but stays wide enough for Discord to show it large.
  // cells: [{name (item) | src, cap, color}]
  const MAX_CELLS = 36;
  function gridCard(title, sub, legend, cells, max) {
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
    const limit = max || MAX_CELLS;
    const shown = cells.length > limit ? cells.slice(0, limit - 1) : cells;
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
      byRole(crows).map((r) => ({ name: r.weapon || r.mount, cap: r.role, color: catColor(r.category) })), Infinity);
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

  const HOME_TITLE = 'Albion Builds · Muspelmheim';
  const HOME_DESC = 'Builds y compos de la guild Muspelmheim (Albion Online, servidor Europa): ZvZ, Ava, gank, ' +
    'mazmorras, arenas… con habilidades, precios estimados y copia directa al juego.';

  // The preview tags of a page (Discord, WhatsApp… read these). url: its address.
  function metaTags(p, site, url, indent) {
    const meta = (prop, value, attr) => indent + '<meta ' + (attr || 'property') + '="' + prop + '" content="' + esc(value) + '">\n';
    const img = p.card ? site + DIR + 'img/' + (p.img || p.name) + '.jpg?v=' + cardHash(p.card) : null;
    return indent + '<title>' + esc(p.title) + '</title>\n' +
      meta('description', p.description, 'name') +
      meta('og:site_name', HOME_TITLE) +
      meta('og:type', 'website') +
      meta('og:title', p.title) +
      meta('og:description', p.description) +
      meta('og:url', url) +
      (img ? meta('og:image', img) + meta('og:image:width', p.card.w) + meta('og:image:height', p.card.h) : '') +
      meta('twitter:card', img ? 'summary_large_image' : 'summary', 'name') +
      meta('theme-color', p.color, 'name');
  }

  // Old preview page s/<name>.html (links shared before the clean addresses): same tags, and it
  // sends the visitor on to the screen's clean address. site: absolute site root, ending in "/".
  function html(p, site) {
    const target = '../' + Router.path(Router.parse(p.hash));
    return '<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n' +
      metaTags(p, site, site + Router.path(Router.parse(p.hash)), '') +
      '<script>location.replace(\'' + target.replace(/[\\']/g, '\\$&') + '\');</script>\n' +
      '<noscript><meta http-equiv="refresh" content="0; url=' + esc(target) + '"></noscript>\n' +
      '</head>\n<body>\n<p><a href="' + esc(target) + '">' + esc(p.title) + '</a></p>\n</body>\n</html>\n';
  }

  // Every clean address the site serves as a real file (home first): path relative to the root.
  function sitePages(data) {
    const home = { name: 'home', img: 'home', title: HOME_TITLE, description: HOME_DESC, color: ACCENT, card: homeCard(data) };
    const extra = [{ view: 'matrix' }, { view: 'search', q: '', filters: {} }]
      .map((route) => Object.assign({}, home, { path: Router.path(route) }));
    return [Object.assign({ path: '' }, home)].concat(
      pages(data).map((p) => Object.assign({ path: Router.path(Router.parse(p.hash)) }, p)), extra);
  }

  // index.html as the page at p.path: the block between <!-- share --> and <!-- /share --> gets
  // p's preview tags and a <base> pointing at the site root, so the page's relative files
  // (style.css, src/…, data/…) load from any depth. notFound: for 404.html (any depth).
  function appHtml(template, p, site, notFound) {
    const depth = p.path.split('?')[0].split('/').filter(Boolean).length;
    const base = notFound ? new URL(site).pathname : depth ? '../'.repeat(depth) : './';
    const block = '  <!-- share -->\n  <base href="' + base + '">\n' +
      metaTags(p, site, site + p.path, '  ') + '  <!-- /share -->';
    const out = template.replace(/  <!-- share -->[\s\S]*?<!-- \/share -->/, block);
    if (out === template && !template.includes(block)) throw new Error('index.html has no <!-- share --> block');
    return out;
  }

  return { name: name, pages: pages, html: html, sitePages: sitePages, appHtml: appHtml, homeCard: homeCard, cardHash: cardHash, DIR: DIR };
});
