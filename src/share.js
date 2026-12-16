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

  const icon = (id) => 'https://render.albiononline.com/v1/item/' + id + '.png?size=256';
  const label = (map, k) => map[k] || k;
  const count = (list) => {
    const out = new Map();
    list.forEach((x) => out.set(x, (out.get(x) || 0) + 1));
    return [...out].sort((a, b) => b[1] - a[1]);
  };

  function pages(data) {
    const rows = Builds.flatten(data);
    const out = [];
    const page = (route, title, description, image, color) => out.push({
      name: name(route), hash: Router.format(route), title: title, description: description,
      image: image, color: color || ACCENT,
    });
    data.comps.forEach((c) => {
      const crows = rows.filter((r) => r.compId === c.id);
      crows.forEach((r) => {
        const gear = ARMOR.map((k) => r[k] && (Items.es(r[k]) || r[k])).filter(Boolean);
        page({ view: 'build', compId: c.id, index: r.index },
          [r.role, label(Builds.CATEGORY_ES, r.category), label(Builds.TREE_ES, r.tree)].join(' · '),
          (r.es || r.en || '') + (r.en && r.es && r.en !== r.es ? ' (' + r.en + ')' : '') +
            (gear.length ? ' · ' + gear.join(', ') : '') + ' · ' + c.name + ' (' + label(Builds.CONTENT_ES, c.content) + ')',
          Items.icon(r.weapon || r.mount, 256), Builds.CATEGORY_COLOR[r.category]);
      });
      const roles = count(crows.map((r) => label(Builds.CATEGORY_ES, r.category))).map(([k, n]) => k + ' ×' + n);
      const top = Builds.compWeapons(rows, c.id);
      page({ view: 'comp', compId: c.id }, c.name + ' · ' + label(Builds.CONTENT_ES, c.content),
        crows.length + ' builds: ' + roles.join(', ') + '. Armas: ' + top.slice(0, 6).map((w) => w.es || w.en).join(', ') + '.',
        top.length ? Items.icon(top[0].weapon, 256) : null);
    });
    [...new Set(data.comps.map((c) => c.content))].forEach((content) => {
      const cs = data.comps.filter((c) => c.content === content);
      const n = rows.filter((r) => r.content === content).length;
      const first = rows.find((r) => r.content === content && r.weapon);
      page({ view: 'activity', content: content }, label(Builds.CONTENT_ES, content) + ' · Albion Builds',
        cs.length + (cs.length === 1 ? ' compo, ' : ' compos, ') + n + ' builds: ' + cs.map((c) => c.name).join(', ') + '.',
        Builds.ACTIVITY_ICON[content] ? icon(Builds.ACTIVITY_ICON[content]) : (first ? Items.icon(first.weapon, 256) : null));
    });
    [...new Set(rows.map((r) => r.tree).filter((t) => t && t !== '?'))].forEach((tree) => {
      const trows = rows.filter((r) => r.tree === tree);
      const weapons = count(trows.map((r) => r.es || r.en)).map(([w]) => w);
      const first = trows.find((r) => r.weapon);
      page({ view: 'tree', tree: tree }, label(Builds.TREE_ES, tree) + ' · Albion Builds',
        trows.length + ' builds de ' + label(Builds.TREE_ES, tree) + ': ' + weapons.slice(0, 8).join(', ') + '.',
        first ? Items.icon(first.weapon, 256) : null);
    });
    return out;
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
      (p.image ? meta('og:image', p.image) : '') +
      meta('twitter:card', 'summary', 'name') +
      meta('theme-color', p.color, 'name') +
      // A visitor goes on to the screen; a hash already on the link (copied from the page) wins.
      '<script>location.replace(\'../\' + (location.hash || \'' + p.hash.replace(/[\\']/g, '\\$&') + '\'));</script>\n' +
      '<noscript><meta http-equiv="refresh" content="0; url=../' + esc(p.hash) + '"></noscript>\n' +
      '</head>\n<body>\n<p><a href="../' + esc(p.hash) + '">' + esc(p.title) + '</a></p>\n</body>\n</html>\n';
  }

  return { name: name, pages: pages, html: html, DIR: DIR };
});
