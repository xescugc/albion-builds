(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Router = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FILTER_KEYS = ['content', 'compId', 'style', 'category', 'tree'];

  function searchRoute(params) {
    const filters = {};
    FILTER_KEYS.forEach(function (k) { if (params.get(k)) filters[k] = params.get(k); });
    return { view: 'search', q: params.get('q') || '', filters: filters };
  }

  // "#/comp/gank-dps/3" -> { view: 'build', compId: 'gank-dps', index: 3 }
  function parse(hash) {
    const h = String(hash || '').replace(/^#/, '');
    if (h.charAt(0) !== '/') {
      // Old links: "#q=…&tree=…" and "#view=matrix".
      const p = new URLSearchParams(h);
      if (p.get('view') === 'matrix') return { view: 'matrix' };
      if (h) return searchRoute(p);
      return { view: 'home' };
    }
    const qAt = h.indexOf('?');
    let path;
    try {
      path = (qAt === -1 ? h : h.slice(0, qAt)).split('/').filter(Boolean).map(decodeURIComponent);
    } catch (e) {
      return { view: 'notfound' }; // malformed %-escape (hand-edited or cut link)
    }
    const query = new URLSearchParams(qAt === -1 ? '' : h.slice(qAt + 1));
    const [view, a, b] = path;
    if (view === 'tree' && a) return { view: 'tree', tree: a };
    if (view === 'activity' && a) return { view: 'activity', content: a };
    if (view === 'comp' && a) {
      return /^\d+$/.test(b || '') ? { view: 'build', compId: a, index: Number(b) } : { view: 'comp', compId: a };
    }
    if (view === 'search') return searchRoute(query);
    if (view === 'matrix') return { view: 'matrix' };
    return { view: 'home' };
  }

  function format(route) {
    const e = encodeURIComponent;
    switch (route.view) {
      case 'tree': return '#/tree/' + e(route.tree);
      case 'activity': return '#/activity/' + e(route.content);
      case 'comp': return '#/comp/' + e(route.compId);
      case 'build': return '#/comp/' + e(route.compId) + '/' + route.index;
      case 'matrix': return '#/matrix';
      case 'search': {
        const p = new URLSearchParams();
        if (route.q) p.set('q', route.q);
        FILTER_KEYS.forEach(function (k) { if (route.filters && route.filters[k]) p.set(k, route.filters[k]); });
        const s = p.toString().replace(/\+/g, '%20');
        return '#/search' + (s ? '?' + s : '');
      }
      default: return '#/';
    }
  }

  // Clean addresses (no "#"), relative to the site root: "comp/gank-dps/3/", "search/?q=…".
  // Each screen is a real folder with its own index.html (tools/gen-share.js), so GitHub Pages
  // serves it and link previews can read its tags.
  function path(route) {
    const h = format(route).slice(1); // "/comp/gank-dps/3", "/search?q=x" or "/"
    const q = h.indexOf('?');
    const p = (q === -1 ? h : h.slice(0, q)).replace(/^\//, '');
    return (p ? p + '/' : '') + (q === -1 ? '' : h.slice(q));
  }

  // The route of a clean address: pathname after the site root, and location.search.
  function fromPath(p, search) {
    const clean = String(p || '').replace(/(^|\/)index\.html$/, '');
    const route = parse('#/' + clean + (search || ''));
    // An address that names no screen (served by 404.html) is "not found", not home.
    return route.view === 'home' && clean.replace(/\//g, '') ? { view: 'notfound' } : route;
  }

  return { parse: parse, format: format, path: path, fromPath: fromPath };
});
