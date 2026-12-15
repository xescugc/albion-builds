(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aliases'), require('./weapons'));
  else root.Builds = factory(root.Aliases, root.Weapons);
})(typeof self !== 'undefined' ? self : this, function (Aliases, Weapons) {
  'use strict';

  const CATEGORIES = ['caller', 'tank', 'support', 'debuff', 'dps', 'healer', 'mount', 'scout', 'looter'];
  const ITEM_FIELDS = ['weapon', 'offhand', 'head', 'chest', 'shoes', 'cape', 'food', 'potion', 'mount'];

  function validate(data) {
    if (!data || !Array.isArray(data.comps)) return ['data.comps must be an array'];
    const errors = [];
    const ids = new Set();
    data.comps.forEach(function (c, i) {
      const where = 'comps[' + i + ']';
      if (!c.id) errors.push(where + ': missing id');
      else if (ids.has(c.id)) errors.push(where + ': duplicate id "' + c.id + '"');
      else ids.add(c.id);
      if (!c.name) errors.push(where + ': missing name');
      if (!c.content) errors.push(where + ': missing content');
      if (!Array.isArray(c.builds) || c.builds.length === 0) {
        errors.push(where + ': builds must be a non-empty array');
        return;
      }
      c.builds.forEach(function (b, j) {
        const w = where + '.builds[' + j + ']';
        if (!b.role) errors.push(w + ': missing role');
        if (!b.weapon && !b.mount) errors.push(w + ': needs a weapon or a mount');
        if (CATEGORIES.indexOf(b.category) === -1) {
          errors.push(w + ': category must be one of ' + CATEGORIES.join(', '));
        }
        (b.verify || []).forEach(function (f) {
          if (ITEM_FIELDS.indexOf(f) === -1) errors.push(w + ': verify field "' + f + '" is not an item field');
        });
        if (b.party !== undefined && !(Array.isArray(b.party) && b.party.every(Number.isInteger))) {
          errors.push(w + ': party must be an array of integers');
        }
      });
    });
    return errors;
  }

  const FILTER_KEYS = ['content', 'compId', 'style', 'category', 'tree'];
  // Spanish names of the weapon trees (shown in the page and searchable).
  const TREE_ES = {
    Arcane: 'Arcano', Axe: 'Hacha', Bow: 'Arco', Crossbow: 'Ballesta', Cursed: 'Maldito',
    Dagger: 'Daga', Fire: 'Fuego', Frost: 'Escarcha', Hammer: 'Martillo', Holy: 'Sagrado',
    Mace: 'Maza', Nature: 'Naturaleza', Quarterstaff: 'Bastón', Shapeshifter: 'Cambiaformas',
    Spear: 'Lanza', Sword: 'Espada', 'War Gloves': 'Guanteletes', Mount: 'Montura',
  };

  function identify(b) {
    // The weapon item (game data) is the truth; sheet role labels can mislead.
    const item = Weapons.find(b.weapon) || (!b.weapon && Weapons.find(b.mount));
    if (item) return item;
    const byRole = Aliases.resolve(b.role);
    if (byRole && byRole.tree !== 'Generic') return byRole;
    return Aliases.resolve(b.weapon) || Aliases.resolve(b.mount) || byRole ||
      { en: b.weapon || b.mount || b.role, tree: '?' };
  }

  function flatten(data) {
    const out = [];
    data.comps.forEach(function (c) {
      c.builds.forEach(function (b) {
        const info = identify(b);
        const row = Object.assign({}, b, {
          compId: c.id,
          compName: c.name,
          content: c.content,
          style: c.style || '',
          en: info.en,
          es: info.es || '',
          tree: info.tree,
        });
        const byRole = Aliases.resolve(b.role);
        row._roleEn = byRole ? byRole.en : '';
        const parts = [row.role, row.en, row.es, row.tree, TREE_ES[row.tree], row.compName, row.notes]
          .concat(ITEM_FIELDS.map(function (f) { return row[f]; }))
          .concat(row.swaps || []);
        row._hay = Aliases.normalize(parts.filter(Boolean).join(' '));
        out.push(row);
      });
    });
    return out;
  }

  function search(rows, query, filters) {
    filters = filters || {};
    const q = Aliases.normalize(query);
    const exact = q ? Aliases.lookup(q) : null;
    const tokens = q ? q.split(' ') : [];
    return rows.filter(function (r) {
      for (let i = 0; i < FILTER_KEYS.length; i++) {
        const k = FILTER_KEYS[i];
        if (filters[k] && r[k] !== filters[k]) return false;
      }
      if (!q) return true;
      // Query is exactly a weapon alias ("sc", "maracas", "mace"):
      // match that weapon, or the whole tree when the query is a tree name.
      // Role words (tank, dps, healer) mean the build's role category.
      if (exact && exact.tree === 'Generic') return r.category === Aliases.normalize(exact.en);
      if (exact) return r.en === exact.en || r._roleEn === exact.en || Aliases.normalize(r.tree) === q;
      return tokens.every(function (t) { return r._hay.indexOf(t) !== -1; });
    });
  }

  function facets(rows) {
    const out = {};
    FILTER_KEYS.forEach(function (k) {
      out[k] = Array.from(new Set(rows.map(function (r) { return r[k]; }).filter(Boolean))).sort();
    });
    return out;
  }

  // Content x weapon tree: the distinct weapons that have a build for that content.
  function matrix(rows) {
    const cells = {};
    rows.forEach(function (r) {
      const byTree = cells[r.content] = cells[r.content] || {};
      const list = byTree[r.tree] = byTree[r.tree] || [];
      if (list.indexOf(r.en) === -1) list.push(r.en);
    });
    Object.keys(cells).forEach(function (c) {
      Object.keys(cells[c]).forEach(function (t) { cells[c][t].sort(); });
    });
    const f = facets(rows);
    return { contents: f.content, trees: f.tree, cells: cells };
  }

  return {
    matrix: matrix,
    validate: validate,
    flatten: flatten,
    search: search,
    facets: facets,
    CATEGORIES: CATEGORIES,
    ITEM_FIELDS: ITEM_FIELDS,
    FILTER_KEYS: FILTER_KEYS,
    TREE_ES: TREE_ES,
  };
});
