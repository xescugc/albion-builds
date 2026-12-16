(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aliases'), require('./weapons'), require('./items'));
  else root.Builds = factory(root.Aliases, root.Weapons, root.Items);
})(typeof self !== 'undefined' ? self : this, function (Aliases, Weapons, Items) {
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
        // "abilities" are confirmed picks; "suggest" holds unconfirmed ones taken from similar
        // public builds, for slots the sheet does not give. Both map item field -> slot -> ability id.
        ['abilities', 'suggest'].forEach(function (field) {
          if (b[field] === undefined) return;
          Object.keys(b[field] || {}).forEach(function (slot) {
            if (ITEM_FIELDS.indexOf(slot) === -1) {
              errors.push(w + ': ' + field + ' slot "' + slot + '" is not an item field');
              return;
            }
            const picks = b[field][slot] || {};
            Object.keys(picks).forEach(function (k) {
              if (typeof picks[k] !== 'string' || !picks[k]) {
                errors.push(w + ': ' + field + '.' + slot + '.' + k + ' must be an ability id');
              } else if (field === 'suggest' && ((b.abilities || {})[slot] || {})[k] !== undefined) {
                errors.push(w + ': suggest.' + slot + '.' + k + ' is already confirmed in abilities');
              }
            });
          });
        });
        if (b.party !== undefined && !(Array.isArray(b.party) && b.party.every(Number.isInteger))) {
          errors.push(w + ': party must be an array of integers');
        }
      });
    });
    return errors;
  }

  const FILTER_KEYS = ['content', 'compId', 'style', 'category', 'tree'];
  // The weapon whose icon stands for each tree on the home screen.
  const TREE_ICON = {
    Arcane: 'Arcane Staff', Axe: 'Battleaxe', Bow: 'Bow', Crossbow: 'Crossbow', Cursed: 'Cursed Staff',
    Dagger: 'Dagger', Fire: 'Fire Staff', Frost: 'Frost Staff', Hammer: 'Hammer', Holy: 'Holy Staff',
    Mace: 'Mace', Nature: 'Nature Staff', Quarterstaff: 'Quarterstaff', Shapeshifter: 'Prowling Staff',
    Spear: 'Spear', Sword: 'Broadsword', 'War Gloves': 'Brawler Gloves', Mount: 'Command Mammoth',
  };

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
      c.builds.forEach(function (b, index) {
        const info = identify(b);
        const row = Object.assign({}, b, {
          compId: c.id,
          index: index,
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
          .concat(row.swaps || [])
          .concat(ITEM_FIELDS.map(function (f) { return Items.es(row[f]); }))
          .concat((row.swaps || []).map(Items.es));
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

  const CATEGORY_ORDER = CATEGORIES; // the sheet legend order

  // A tree's activities, each with its weapons (and the builds using each weapon).
  function byTree(rows, tree) {
    const acts = {};
    rows.forEach(function (r) {
      if (r.tree !== tree) return;
      const a = acts[r.content] = acts[r.content] || {};
      const w = a[r.en] = a[r.en] || { en: r.en, es: r.es, rows: [] };
      w.rows.push(r);
    });
    return Object.keys(acts).sort().map(function (content) {
      const weapons = Object.keys(acts[content]).sort().map(function (en) { return acts[content][en]; });
      return { content: content, weapons: weapons };
    });
  }

  // The comps of an activity, in data order.
  function byActivity(rows, content) {
    const out = [];
    const seen = {};
    rows.forEach(function (r) {
      if (r.content !== content) return;
      if (!seen[r.compId]) {
        seen[r.compId] = { compId: r.compId, compName: r.compName, style: r.style, count: 0 };
        out.push(seen[r.compId]);
      }
      seen[r.compId].count++;
    });
    return out;
  }

  // A comp's builds grouped by role type, in CATEGORY_ORDER.
  function compRoles(rows, compId) {
    const mine = rows.filter(function (r) { return r.compId === compId; });
    return CATEGORY_ORDER.map(function (cat) {
      return { category: cat, rows: mine.filter(function (r) { return r.category === cat; }) };
    }).filter(function (g) { return g.rows.length; });
  }

  // A comp's distinct weapons (sheet text in `weapon`, game name in `en`), most used first.
  function compWeapons(rows, compId) {
    const out = [];
    const seen = {};
    rows.forEach(function (r) {
      if (r.compId !== compId || !r.weapon) return;
      const key = r.en || r.weapon;
      if (!seen[key]) {
        seen[key] = { weapon: r.weapon, en: key, es: r.es, count: 0 };
        out.push(seen[key]);
      }
      seen[key].count++;
    });
    return out.map(function (w, i) { return [w, i]; })
      .sort(function (a, b) { return b[0].count - a[0].count || a[1] - b[1]; })
      .map(function (x) { return x[0]; });
  }

  // Spanish labels, shared by the page and the link previews. CONTENT_ES order = activity order on the home screen.
  const CONTENT_ES = {
    zvz: 'ZvZ', ava: 'Ava', 'ava-roads': 'Caminos de Avalon', gank: 'Gank', hce: 'HCE (Expediciones)',
    'group-dungeon': 'Mazmorras grupales', tracking: 'Rastreos', 'world-boss': 'World Boss',
    drag: 'Drag', arena: 'Arenas',
  };
  const CATEGORY_ES = {
    caller: 'Caller', tank: 'Tanque', support: 'Soporte', debuff: 'Debuff', dps: 'DPS',
    healer: 'Healer', mount: 'Montura', scout: 'Scout', looter: 'Looter',
  };
  // Same colours as style.css --caller, --tank…
  const CATEGORY_COLOR = {
    caller: '#22c7d6', tank: '#3b82f6', support: '#eab308', debuff: '#f97316', dps: '#ef4444',
    healer: '#22c55e', mount: '#d946ef', scout: '#94a3b8', looter: '#a16207',
  };
  // Game icons standing for an activity (only where the game has a fitting one).
  const ACTIVITY_ICON = {
    zvz: 'T8_MOUNT_MAMMOTH_BATTLE', ava: 'QUESTITEM_TOKEN_AVALON', 'ava-roads': 'QUESTITEM_TOKEN_AVALON',
    'group-dungeon': 'T4_RANDOM_DUNGEON_TOKEN_1', tracking: 'T8_2H_TOOL_TRACKING', arena: 'QUESTITEM_TOKEN_ARENA_UNRANKED',
  };

  return {
    CONTENT_ES: CONTENT_ES, CATEGORY_ES: CATEGORY_ES, CATEGORY_COLOR: CATEGORY_COLOR, ACTIVITY_ICON: ACTIVITY_ICON,
    compWeapons: compWeapons,
    byTree: byTree,
    byActivity: byActivity,
    compRoles: compRoles,
    CATEGORY_ORDER: CATEGORY_ORDER,
    matrix: matrix,
    validate: validate,
    flatten: flatten,
    search: search,
    facets: facets,
    CATEGORIES: CATEGORIES,
    ITEM_FIELDS: ITEM_FIELDS,
    FILTER_KEYS: FILTER_KEYS,
    TREE_ES: TREE_ES,
    TREE_ICON: TREE_ICON,
  };
});
