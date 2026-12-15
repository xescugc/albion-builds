(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const FILTERS = Builds.FILTER_KEYS;
  const SLOTS = {
    weapon: 'Arma', offhand: 'Secundaria', head: 'Casco', chest: 'Pecho', shoes: 'Botas',
    cape: 'Capa', food: 'Comida', potion: 'Poción', mount: 'Montura',
  };
  // Also the order activities appear on the home screen.
  const CONTENT = {
    zvz: 'ZvZ', ava: 'Ava', 'ava-roads': 'Caminos de Avalon', gank: 'Gank', hce: 'HCE (Expediciones)',
    'group-dungeon': 'Mazmorras grupales', tracking: 'Rastreos', 'world-boss': 'World Boss',
    drag: 'Drag', arena: 'Arenas',
  };
  const TREE = Builds.TREE_ES;
  const CATEGORY = {
    caller: 'Caller', tank: 'Tanque', support: 'Soporte', debuff: 'Debuff', dps: 'DPS',
    healer: 'Healer', mount: 'Montura', scout: 'Scout', looter: 'Looter',
  };
  const STYLE = { kite: 'Kite', 'front-to-back': 'Front to back', oneshot: 'Oneshot' };
  const SPELL_SLOTS = { weapon: 'Arma', head: 'Casco', chest: 'Pecho', shoes: 'Botas' };

  let rows = [];
  let comps = Object.create(null);
  // Scroll position per screen, so Back returns to where you were in a long list.
  const scrolls = Object.create(null);
  let shownHash = null;

  const label = (map, v) => map[v] || v;
  const go = (route) => Router.format(route);

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function link(href, cls, text) {
    const a = el('a', cls, text);
    a.href = href;
    return a;
  }

  // Item icon from the game's render service; hidden if it fails to load.
  function icon(name, size) {
    const url = Items.icon(name, size || 64);
    if (!url) return null;
    const img = el('img');
    img.loading = 'lazy';
    img.src = url;
    img.alt = name;
    img.addEventListener('error', () => { img.hidden = true; });
    return img;
  }

  function add(parent, ...kids) {
    kids.forEach((k) => { if (k) parent.appendChild(k); });
    return parent;
  }

  // Spanish first, English after: "Patas de oso · Bear Paws".
  function bilingual(es, en) {
    return es && es !== en ? es + ' · ' + en : en;
  }

  function weaponNames(r) {
    return bilingual(r.es, r.en);
  }

  // One build as a clickable row: weapon icon, role, weapon names, where it's from.
  function buildRow(r, showComp) {
    const a = link(go({ view: 'build', compId: r.compId, index: r.index }), 'row cat-' + r.category);
    const txt = el('span', 'txt');
    add(txt, el('b', null, r.role), el('small', null, weaponNames(r)));
    if (showComp) txt.appendChild(el('small', null, label(CONTENT, r.content) + ' · ' + r.compName));
    return add(a, icon(r.weapon || r.mount, 64), txt);
  }

  function crumbs(parts) {
    const p = el('p', 'crumbs');
    parts.forEach((x, i) => {
      if (i) p.appendChild(document.createTextNode(' › '));
      p.appendChild(x.href ? link(x.href, null, x.text) : document.createTextNode(x.text));
    });
    return p;
  }

  function notFound() {
    return [el('h1', null, 'No encontrado'), add(el('p', 'pad'), link('#/', null, 'Volver al inicio'))];
  }

  function contentsInOrder() {
    const present = new Set(rows.map((r) => r.content));
    const known = Object.keys(CONTENT).filter((c) => present.has(c));
    return known.concat([...present].filter((c) => !CONTENT[c]).sort());
  }

  // ---- screens ---------------------------------------------------------

  function home() {
    const trees = Builds.facets(rows).tree;
    const treeTiles = el('div', 'tiles');
    trees.forEach((t) => {
      const acts = Builds.byTree(rows, t);
      const a = link(go({ view: 'tree', tree: t }), 'tile');
      const txt = el('span');
      add(txt, el('b', null, label(TREE, t)), el('small', null, acts.length + (acts.length === 1 ? ' actividad' : ' actividades')));
      treeTiles.appendChild(add(a, icon('T8 ' + Builds.TREE_ICON[t], 64), txt));
    });
    const actTiles = el('div', 'tiles');
    contentsInOrder().forEach((c) => {
      const list = Builds.byActivity(rows, c);
      const builds = list.reduce((n, x) => n + x.count, 0);
      const a = link(go({ view: 'activity', content: c }), 'tile');
      const txt = el('span');
      add(txt, el('b', null, label(CONTENT, c)),
        el('small', null, list.length + (list.length === 1 ? ' compo · ' : ' compos · ') + builds + ' builds'));
      actTiles.appendChild(add(a, txt));
    });
    return [
      el('h1', null, '¿Qué quieres hacer?'),
      el('h2', null, 'Voy a… (elige la actividad)'), actTiles,
      el('h2', null, 'Tengo… (elige tu rama de arma)'), treeTiles,
    ];
  }

  function tree(t) {
    const acts = Builds.byTree(rows, t);
    if (!acts.length) return notFound();
    const out = [
      crumbs([{ text: 'Inicio', href: '#/' }, { text: 'Tengo: ' + label(TREE, t) }]),
      el('h1', null, 'Con ' + label(TREE, t) + ' puedes ir a…'),
    ];
    acts.forEach((a) => {
      const block = el('section', 'block');
      block.appendChild(add(el('h3'), link(go({ view: 'activity', content: a.content }), null, label(CONTENT, a.content))));
      const chips = el('div', 'chips');
      const uses = el('ul', 'uses');
      a.weapons.forEach((w) => {
        const first = w.rows[0];
        const chip = link(go({ view: 'build', compId: first.compId, index: first.index }), 'chip');
        add(chip, icon(w.en, 64), el('span', null, bilingual(w.es, w.en)));
        if (w.rows.length > 1) chip.appendChild(el('span', 'n', '×' + w.rows.length));
        chips.appendChild(chip);
        if (w.rows.length > 1) {
          w.rows.forEach((r) => {
            const li = el('li');
            li.appendChild(link(go({ view: 'build', compId: r.compId, index: r.index }), null, (w.es || w.en) + ': ' + r.role + ' (' + r.compName + ')'));
            uses.appendChild(li);
          });
        }
      });
      add(block, chips, uses.children.length ? uses : null);
      out.push(block);
    });
    return out;
  }

  function activity(c) {
    const list = Builds.byActivity(rows, c);
    if (!list.length) return notFound();
    const box = el('div', 'list');
    list.forEach((x) => {
      const a = link(go({ view: 'comp', compId: x.compId }), 'row');
      const txt = el('span', 'txt');
      add(txt, el('b', null, x.compName),
        el('small', null, x.count + ' builds' + (x.style ? ' · ' + label(STYLE, x.style) : '')));
      box.appendChild(add(a, txt));
    });
    return [
      crumbs([{ text: 'Inicio', href: '#/' }, { text: 'Voy a: ' + label(CONTENT, c) }]),
      el('h1', null, label(CONTENT, c) + ': compos'),
      box,
    ];
  }

  function comp(id) {
    const c = comps[id];
    if (!c) return notFound();
    const out = [
      crumbs([{ text: 'Inicio', href: '#/' }, { text: label(CONTENT, c.content), href: go({ view: 'activity', content: c.content }) }, { text: c.name }]),
      el('h1', null, c.name),
    ];
    Builds.compRoles(rows, id).forEach((g) => {
      out.push(el('h2', null, label(CATEGORY, g.category) + ' (' + g.rows.length + ')'));
      const box = el('div', 'list');
      g.rows.forEach((r) => box.appendChild(buildRow(r, false)));
      out.push(box);
    });
    return out;
  }

  // In-game inventory layout (bag slot left empty: builds don't set it).
  const GEAR_AREAS = ['bag', 'head', 'cape', 'weapon', 'chest', 'offhand', 'shoes'];
  const CONSUMABLES = ['potion', 'food', 'mount'];
  const ABILITY_ITEMS = ['weapon', 'head', 'chest', 'shoes'];
  // Key letters as the game shows them; the item's active ability key depends on the slot.
  const ABILITY_KEY = { q: 'Q', w: 'W', e: 'E' };
  const ACTIVE_KEY = { head: 'D', chest: 'R', shoes: 'F' };
  const ABILITY_LABEL = { q: 'Q', w: 'W', e: 'E', a: 'Activa', p: 'Pasiva' };

  // A square icon cell; its name shows on hover (title) and, on tap, in the caption line.
  function cell(cls, url, name, caption) {
    const box = el('button', cls);
    box.type = 'button';
    box.title = name;
    box.setAttribute('aria-label', name);
    if (url) {
      const img = el('img');
      img.loading = 'lazy';
      img.src = url;
      img.alt = '';
      img.addEventListener('error', () => { img.hidden = true; });
      box.appendChild(img);
    }
    box.addEventListener('click', () => { caption.textContent = name; });
    return box;
  }

  function itemName(k, v) {
    const es = Items.es(v);
    return SLOTS[k] + ': ' + (es ? es + ' · ' + v : v);
  }

  function gearGrid(r, caption) {
    const grid = el('div', 'gear');
    const twoHanded = r.weapon && !r.offhand && (Weapons.find(r.weapon) || {}).hands === 2;
    GEAR_AREAS.forEach((k) => {
      let c;
      if (r[k]) c = cell('g', Items.icon(r[k], 128), itemName(k, r[k]), caption);
      else if (k === 'offhand' && twoHanded) c = cell('g ghost', Items.icon(r.weapon, 128), 'Arma a dos manos', caption);
      else { c = el('span', 'g empty'); }
      c.style.gridArea = k;
      grid.appendChild(c);
    });
    const extra = el('div', 'consumables');
    CONSUMABLES.forEach((k) => { if (r[k]) extra.appendChild(cell('g', Items.icon(r[k], 128), itemName(k, r[k]), caption)); });
    return add(el('div', 'equipment'), add(el('h2', null, 'Equipo'), null), grid, extra.children.length ? extra : null);
  }

  // Right-hand panel: one line per item with the abilities to pick on it.
  function abilityPanel(r, caption) {
    const ab = Object.assign({}, r.abilities || {});
    // The weapon's E is fixed by the game, so it is filled in for every build.
    const e = r.weapon && Spells.weaponE(Items.id(r.weapon));
    if (e) {
      const w = ab.weapon || {};
      ab.weapon = {};
      ['q', 'w'].forEach((k) => { if (w[k]) ab.weapon[k] = w[k]; });
      ab.weapon.e = e;
      Object.keys(w).forEach((k) => { if (!(k in ab.weapon)) ab.weapon[k] = w[k]; });
    }
    const lines = ABILITY_ITEMS.filter((k) => ab[k] && r[k]);
    if (!lines.length) return null;
    const panel = add(el('div', 'spells'), el('h2', null, 'Habilidades'));
    lines.forEach((k) => {
      const line = el('div', 'sline');
      line.appendChild(cell('si item', Items.icon(r[k], 64), itemName(k, r[k]), caption));
      line.appendChild(el('span', 'arrow', '›'));
      Object.keys(ab[k]).forEach((key) => {
        const id = ab[k][key];
        const es = Spells.es(id) || id;
        const en = Spells.en(id);
        const name = ABILITY_LABEL[key] + ': ' + (en && en !== es ? es + ' · ' + en : es);
        const c = cell('si' + (key === 'p' ? ' passive' : ''), Spells.icon(id, 64), name, caption);
        const letter = key === 'a' ? ACTIVE_KEY[k] : ABILITY_KEY[key];
        if (letter) c.appendChild(el('small', null, letter));
        line.appendChild(c);
      });
      panel.appendChild(line);
    });
    return panel;
  }

  function spellsText(sp) {
    return Object.keys(SPELL_SLOTS).filter((k) => sp[k]).map((k) =>
      SPELL_SLOTS[k] + ' ' + Object.keys(sp[k]).map((s) => s.toUpperCase() + sp[k][s]).join(' ')
    ).join(' · ');
  }

  function build(id, index) {
    const c = comps[id];
    const r = rows.find((x) => x.compId === id && x.index === index);
    if (!c || !r) return notFound();
    const head = el('h1', null, r.role);
    head.appendChild(el('span', 'badge', label(CATEGORY, r.category)));
    head.appendChild(el('span', 'badge', label(TREE, r.tree)));
    const out = [
      crumbs([
        { text: 'Inicio', href: '#/' },
        { text: label(CONTENT, c.content), href: go({ view: 'activity', content: c.content }) },
        { text: c.name, href: go({ view: 'comp', compId: id }) },
        { text: r.role },
      ]),
      head,
      el('p', 'pad muted', weaponNames(r)),
    ];
    const caption = el('p', 'caption muted', 'Pasa el ratón o toca un icono para ver su nombre.');
    out.push(add(el('div', 'loadout'), gearGrid(r, caption), abilityPanel(r, caption)), caption);
    if (r.spells) out.push(add(el('p', 'extra'), el('b', null, 'Habilidades: '), document.createTextNode(spellsText(r.spells))));
    if (r.swaps && r.swaps.length) {
      const p = add(el('div', 'extra'), el('b', null, 'Cambios / alternativas'));
      const chips = el('div', 'chips');
      r.swaps.forEach((s) => {
        const chip = add(el('span', 'chip'), icon(s, 64), el('span', null, Items.es(s) || s));
        chip.title = s;
        chips.appendChild(chip);
      });
      out.push(add(p, chips));
    }
    if (r.notes) out.push(el('p', 'extra muted', r.notes));
    out.push(add(el('p', 'extra'), link(go({ view: 'comp', compId: id }), null, '← Ver toda la compo')));
    return out;
  }

  function matrixView() {
    const m = Builds.matrix(rows);
    const table = el('table');
    table.id = 'matrix';
    const head = el('tr');
    head.appendChild(el('th', null, ''));
    m.trees.forEach((t) => head.appendChild(el('th', null, label(TREE, t))));
    head.appendChild(el('th', null, 'Total'));
    const thead = add(el('thead'), head);
    const tbody = el('tbody');
    const order = contentsInOrder();
    const max = Math.max(1, ...order.flatMap((c) => m.trees.map((t) => (m.cells[c][t] || []).length)));
    order.forEach((c) => {
      const tr = el('tr');
      tr.appendChild(add(el('th'), link(go({ view: 'activity', content: c }), null, label(CONTENT, c))));
      let total = 0;
      m.trees.forEach((t) => {
        const list = m.cells[c][t] || [];
        total += list.length;
        const td = el('td');
        if (list.length) {
          td.title = list.join('\n');
          td.style.background = 'rgba(232, 116, 59, ' + (0.15 + 0.6 * list.length / max).toFixed(2) + ')';
          td.appendChild(link(go({ view: 'search', q: '', filters: { content: c, tree: t } }), null, String(list.length)));
        }
        tr.appendChild(td);
      });
      tr.appendChild(el('td', 'total', String(total)));
      tbody.appendChild(tr);
    });
    return [
      el('h1', null, 'Matriz: contenido × rama'),
      el('p', 'pad muted', 'Número de armas distintas de cada rama con build para cada contenido. Pulsa un número para ver esas builds.'),
      add(el('div', 'matrix-wrap'), add(table, thead, tbody)),
    ];
  }

  // ---- search (kept mounted so typing doesn't lose focus) ---------------

  function searchState() {
    const filters = {};
    FILTERS.forEach((k) => { if ($('#f-' + k).value) filters[k] = $('#f-' + k).value; });
    return { view: 'search', q: $('#q').value, filters: filters };
  }

  function renderSearchResults() {
    const s = searchState();
    history.replaceState(null, '', Router.format(s));
    const found = Builds.search(rows, s.q, s.filters);
    $('#status').textContent = found.length + ' de ' + rows.length + ' builds';
    $('#results').replaceChildren(...found.map((r) => buildRow(r, true)));
  }

  function fillSelect(id, values, map) {
    const s = $(id);
    values.forEach((v) => { const o = el('option', null, label(map || {}, v)); o.value = v; s.appendChild(o); });
  }

  // ---- routing -----------------------------------------------------------

  function render() {
    if (shownHash !== null) scrolls[shownHash] = window.scrollY;
    shownHash = location.hash;
    const route = Router.parse(location.hash);
    const isSearch = route.view === 'search';
    $('#search').hidden = !isSearch;
    $('#app').hidden = isSearch;
    ['home', 'search', 'matrix'].forEach((v) => {
      const a = $('#nav-' + v);
      if (route.view === v) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (isSearch) {
      if (document.activeElement !== $('#q')) $('#q').value = route.q;
      FILTERS.forEach((k) => { $('#f-' + k).value = route.filters[k] || ''; });
      renderSearchResults();
      return;
    }
    let view;
    switch (route.view) {
      case 'tree': view = tree(route.tree); break;
      case 'activity': view = activity(route.content); break;
      case 'comp': view = comp(route.compId); break;
      case 'build': view = build(route.compId, route.index); break;
      case 'matrix': view = matrixView(); break;
      case 'notfound': view = notFound(); break;
      default: view = home();
    }
    $('#app').replaceChildren(...view);
    window.scrollTo(0, scrolls[location.hash] || 0);
  }

  async function init() {
    let data;
    try {
      const res = await fetch('data/builds.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
      const errors = Builds.validate(data);
      if (errors.length) throw new Error(errors.join('; '));
      rows = Builds.flatten(data);
      if (data.updated) $('#updated').textContent = 'Actualizado ' + data.updated;
    } catch (e) {
      $('#app').replaceChildren(el('p', 'pad', 'No se pudieron cargar las builds: ' + e.message));
      return;
    }
    data.comps.forEach((c) => { comps[c.id] = c; });
    const compNames = {};
    data.comps.forEach((c) => { compNames[c.id] = c.name; });
    const f = Builds.facets(rows);
    fillSelect('#f-content', contentsInOrder(), CONTENT);
    fillSelect('#f-compId', data.comps.map((c) => c.id), compNames);
    fillSelect('#f-style', f.style, STYLE);
    fillSelect('#f-category', Builds.CATEGORY_ORDER.filter((c) => f.category.includes(c)), CATEGORY);
    fillSelect('#f-tree', f.tree.slice().sort((a, b) => label(TREE, a).localeCompare(label(TREE, b))), TREE);
    $('#q').addEventListener('input', renderSearchResults);
    FILTERS.forEach((k) => $('#f-' + k).addEventListener('change', renderSearchResults));
    $('#clear').addEventListener('click', () => {
      $('#q').value = '';
      FILTERS.forEach((k) => { $('#f-' + k).value = ''; });
      renderSearchResults();
    });
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.addEventListener('hashchange', render);
    render();
  }

  init();
})();
