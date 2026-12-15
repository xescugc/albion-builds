(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const FILTERS = Builds.FILTER_KEYS;
  const LABELS = {
    weapon: 'Arma', offhand: 'Secundaria', head: 'Casco', chest: 'Pecho', shoes: 'Botas',
    cape: 'Capa', food: 'Comida', potion: 'Poción', mount: 'Montura',
  };
  const CONTENT = {
    zvz: 'ZvZ', ava: 'Ava', drag: 'Drag', 'world-boss': 'World Boss', aspects: 'Aspectos',
    'ava-roads': 'Caminos de Avalon', hce: 'HCE', gank: 'Gank', 'group-dungeon': 'Mazmorras grupales',
    tracking: 'Rastreos', arena: 'Arenas',
  };
  const TREE = {
    Arcane: 'Arcano', Axe: 'Hacha', Bow: 'Arco', Crossbow: 'Ballesta', Cursed: 'Maldito',
    Dagger: 'Daga', Fire: 'Fuego', Frost: 'Escarcha', Hammer: 'Martillo', Holy: 'Sagrado',
    Mace: 'Maza', Nature: 'Naturaleza', Quarterstaff: 'Bastón', Shapeshifter: 'Cambiaformas',
    Spear: 'Lanza', Sword: 'Espada', 'War Gloves': 'Guanteletes', Mount: 'Montura',
  };
  const CATEGORY = {
    caller: 'Caller', tank: 'Tanque', support: 'Soporte', debuff: 'Debuff', dps: 'DPS',
    healer: 'Healer', mount: 'Montura', scout: 'Scout', looter: 'Looter',
  };
  const STYLE = { kite: 'Kite', 'front-to-back': 'Front to back', oneshot: 'Oneshot' };
  const SPELL_SLOTS = { weapon: 'Arma', head: 'Casco', chest: 'Pecho', shoes: 'Botas' };
  let rows = [];
  let compNames = {};
  let view = 'builds';

  const label = (map, v) => map[v] || v;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function readState() {
    const p = new URLSearchParams(location.hash.slice(1));
    $('#q').value = p.get('q') || '';
    FILTERS.forEach((k) => { $('#f-' + k).value = p.get(k) || ''; });
    view = p.get('view') === 'matrix' ? 'matrix' : 'builds';
  }

  function writeState() {
    const p = new URLSearchParams();
    if (view === 'matrix') p.set('view', 'matrix');
    if ($('#q').value) p.set('q', $('#q').value);
    FILTERS.forEach((k) => { const v = $('#f-' + k).value; if (v) p.set(k, v); });
    history.replaceState(null, '', '#' + p.toString());
  }

  function fillSelect(id, values, map) {
    const s = $(id);
    values.forEach((v) => { const o = el('option', null, label(map || {}, v)); o.value = v; s.appendChild(o); });
  }

  function spellsText(sp) {
    return Object.keys(SPELL_SLOTS).filter((k) => sp[k]).map((k) =>
      SPELL_SLOTS[k] + ' ' + Object.keys(sp[k]).map((s) => s.toUpperCase() + sp[k][s]).join(' ')
    ).join(' · ');
  }

  function card(r) {
    const c = el('article', 'card cat-' + r.category);
    const h = el('div', 'card-head');
    h.appendChild(el('h2', null, r.role));
    const names = r.es && r.es !== r.en ? r.en + ' · ' + r.es : r.en;
    if (names && names !== r.role) h.appendChild(el('span', 'en', names));
    const b = el('span', 'badges');
    b.appendChild(el('span', 'badge', label(CATEGORY, r.category)));
    b.appendChild(el('span', 'badge', label(TREE, r.tree)));
    h.appendChild(b);
    c.appendChild(h);
    const party = r.party && r.party.length ? ' · Party ' + r.party.join('/') : '';
    c.appendChild(el('p', 'meta', label(CONTENT, r.content) + ' · ' + r.compName + party));
    const dl = el('dl');
    Object.keys(LABELS).forEach((k) => {
      if (!r[k]) return;
      dl.appendChild(el('dt', null, LABELS[k]));
      const dd = el('dd', null, r[k]);
      if ((r.verify || []).includes(k)) dd.appendChild(el('span', 'verify', 'verificar'));
      dl.appendChild(dd);
    });
    c.appendChild(dl);
    if (r.spells) c.appendChild(el('p', 'spells', 'Habilidades: ' + spellsText(r.spells)));
    if (r.swaps && r.swaps.length) c.appendChild(el('p', 'swaps', 'Cambios: ' + r.swaps.join(', ')));
    if (r.notes) c.appendChild(el('p', 'notes', r.notes));
    return c;
  }

  function renderBuilds() {
    const filters = {};
    FILTERS.forEach((k) => { filters[k] = $('#f-' + k).value; });
    const found = Builds.search(rows, $('#q').value, filters);
    $('#status').textContent = rows.length
      ? found.length + ' de ' + rows.length + ' builds'
      : 'Todavía no hay builds.';
    $('#results').replaceChildren(...found.map(card));
  }

  function renderMatrix() {
    const m = Builds.matrix(rows);
    const table = $('#matrix');
    const head = el('tr');
    head.appendChild(el('th', null, ''));
    m.trees.forEach((t) => head.appendChild(el('th', null, label(TREE, t))));
    head.appendChild(el('th', null, 'Total'));
    const thead = el('thead');
    thead.appendChild(head);
    const tbody = el('tbody');
    const max = Math.max(1, ...m.contents.flatMap((c) => m.trees.map((t) => (m.cells[c][t] || []).length)));
    m.contents.forEach((c) => {
      const tr = el('tr');
      tr.appendChild(el('th', null, label(CONTENT, c)));
      let total = 0;
      m.trees.forEach((t) => {
        const list = m.cells[c][t] || [];
        total += list.length;
        const td = el('td', list.length ? 'has' : '', list.length ? String(list.length) : '');
        if (list.length) {
          td.title = list.join('\n');
          td.style.background = 'rgba(232, 116, 59, ' + (0.15 + 0.6 * list.length / max).toFixed(2) + ')';
          td.addEventListener('click', () => {
            $('#q').value = '';
            FILTERS.forEach((k) => { $('#f-' + k).value = ''; });
            $('#f-content').value = c;
            $('#f-tree').value = t;
            show('builds');
          });
        }
        tr.appendChild(td);
      });
      tr.appendChild(el('td', 'total', String(total)));
      tbody.appendChild(tr);
    });
    table.replaceChildren(thead, tbody);
  }

  function render() {
    $('#view-builds').hidden = view !== 'builds';
    $('#view-matrix').hidden = view !== 'matrix';
    $('#tab-builds').setAttribute('aria-selected', String(view === 'builds'));
    $('#tab-matrix').setAttribute('aria-selected', String(view === 'matrix'));
    writeState();
    if (view === 'matrix') renderMatrix();
    else renderBuilds();
  }

  function show(v) {
    view = v;
    render();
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
      $('#status').textContent = 'No se pudieron cargar las builds: ' + e.message;
      return;
    }
    data.comps.forEach((c) => { compNames[c.id] = c.name; });
    const f = Builds.facets(rows);
    fillSelect('#f-content', f.content, CONTENT);
    fillSelect('#f-compId', f.compId, compNames);
    fillSelect('#f-style', f.style, STYLE);
    fillSelect('#f-category', f.category, CATEGORY);
    fillSelect('#f-tree', f.tree, TREE);
    readState();
    $('#q').addEventListener('input', render);
    FILTERS.forEach((k) => $('#f-' + k).addEventListener('change', render));
    $('#clear').addEventListener('click', () => {
      $('#q').value = '';
      FILTERS.forEach((k) => { $('#f-' + k).value = ''; });
      render();
    });
    $('#tab-builds').addEventListener('click', () => show('builds'));
    $('#tab-matrix').addEventListener('click', () => show('matrix'));
    window.addEventListener('hashchange', () => { readState(); render(); });
    render();
  }

  init();
})();
