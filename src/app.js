(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const FILTERS = Builds.FILTER_KEYS;
  const SLOTS = {
    weapon: 'Arma', offhand: 'Secundaria', head: 'Casco', chest: 'Pecho', shoes: 'Botas',
    cape: 'Capa', food: 'Comida', potion: 'Poción', mount: 'Montura',
  };
  // Also the order activities appear on the home screen.
  const CONTENT = Builds.CONTENT_ES;
  const TREE = Builds.TREE_ES;
  const CATEGORY = Builds.CATEGORY_ES;
  const STYLE = { kite: 'Kite', brawl: 'Brawl', 'mele-clap': 'Mele-Clap', 'front-to-back': 'Front to back', oneshot: 'Oneshot' };
  const SPELL_SLOTS = { weapon: 'Arma', head: 'Casco', chest: 'Pecho', shoes: 'Botas' };

  let rows = [];
  // Daily market prices (data/prices.json), once loaded; the page works without them.
  let prices = null;
  const PRICE_KEY = 'albion-builds-precios';
  const priceSettings = { city: 'Martlock', quality: 4, level: Prices.DEFAULT_LEVEL };
  try { Object.assign(priceSettings, JSON.parse(localStorage.getItem(PRICE_KEY) || '{}')); } catch (e) { /* defaults */ }
  if (!Prices.LEVELS.includes(priceSettings.level)) priceSettings.level = Prices.DEFAULT_LEVEL;
  let comps = Object.create(null);
  // Scroll position per screen, so Back returns to where you were in a long list.
  const scrolls = Object.create(null);
  let shownKey = null; // address of the screen on show (scroll memory, skips repeated renders)
  let shownRoute = null;

  const label = (map, v) => map[v] || v;
  // The site root. Pages at deeper addresses (comp/…/index.html, 404.html) carry a <base> that
  // points at it, so their relative files (data/…, src/…) load from the root too.
  const ROOT = new URL('.', document.baseURI).href;
  const ROOT_PATH = new URL(ROOT).pathname;
  // Every screen has a clean address with its own page (tools/gen-share.js): "comp/gank-dps/3/".
  // In-site links carry it, so a copied or long-pressed link is the shareable address; a plain
  // click stays in the page (see the click handler in init).
  const go = (route) => ROOT + Router.path(route);

  // The screen the address names. Old "#/…" links (and hand-typed hashes) still work.
  function currentRoute() {
    if (location.hash.length > 1) return Router.parse(location.hash);
    const p = location.pathname.startsWith(ROOT_PATH) ? location.pathname.slice(ROOT_PATH.length) : '';
    return Router.fromPath(p, location.search);
  }
  const addressKey = () => location.pathname + location.search + location.hash;

  // Old "#/…" addresses become the clean one, without reloading.
  function syncAddress(route) {
    const url = go(route);
    if (url !== location.href) history.replaceState(history.state, '', url);
  }

  let previews = new Set(); // screens that exist (one preview picture each): they get "Copiar enlace"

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
    return add(a, icon(r.weapon || r.mount, 128), txt);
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
    return [el('h1', null, 'No encontrado'), add(el('p', 'pad'), link(ROOT, null, 'Volver al inicio'))];
  }

  function contentsInOrder() {
    const present = new Set(rows.map((r) => r.content));
    const known = Object.keys(CONTENT).filter((c) => present.has(c));
    return known.concat([...present].filter((c) => !CONTENT[c]).sort());
  }

  // ---- screens ---------------------------------------------------------

  // Game items that stand for an activity; activities without one get a monogram.
  const ACTIVITY_ICON = Builds.ACTIVITY_ICON;

  function img(url, title) {
    const i = el('img');
    i.loading = 'lazy';
    i.src = url;
    i.alt = title || '';
    if (title) i.title = title;
    i.addEventListener('error', () => { i.hidden = true; });
    return i;
  }

  function activityEmblem(c) {
    const id = ACTIVITY_ICON[c];
    if (id) return img('https://render.albiononline.com/v1/item/' + id + '.png?size=128');
    const words = label(CONTENT, c).replace(/\(.*\)/, '').trim().split(/\s+/);
    return el('span', 'mono', words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 3).toUpperCase() : words[0].slice(0, 4).toUpperCase());
  }

  // A row of weapon icons (name on hover), at most `max`, then "+N".
  function weaponStrip(list, max) {
    const strip = el('span', 'wstrip');
    list.slice(0, max).forEach((w) => {
      const i = icon(w.weapon, 128);
      if (i) { i.title = bilingual(w.es, w.en) + (w.count > 1 ? ' ×' + w.count : ''); strip.appendChild(i); }
    });
    if (list.length > max) strip.appendChild(el('span', 'more', '+' + (list.length - max)));
    return strip;
  }

  function activityWeapons(c) {
    const all = {};
    Builds.byActivity(rows, c).forEach((x) => Builds.compWeapons(rows, x.compId).forEach((w) => {
      if (all[w.en]) all[w.en].count += w.count; else all[w.en] = Object.assign({}, w);
    }));
    return Object.values(all).sort((p, q) => q.count - p.count);
  }

  function home() {
    const actTiles = el('div', 'acts');
    contentsInOrder().forEach((c) => {
      const list = Builds.byActivity(rows, c);
      const builds = list.reduce((n, x) => n + x.count, 0);
      const a = link(go({ view: 'activity', content: c }), 'act');
      const txt = el('span', 'txt');
      add(txt, el('b', null, label(CONTENT, c)),
        el('small', null, list.length + (list.length === 1 ? ' compo · ' : ' compos · ') + builds + ' builds'),
        weaponStrip(activityWeapons(c), 6));
      actTiles.appendChild(add(a, add(el('span', 'emblem'), activityEmblem(c)), txt));
    });
    const treeTiles = el('div', 'trees');
    Builds.facets(rows).tree.forEach((t) => {
      const n = Builds.byTree(rows, t).length;
      const a = link(go({ view: 'tree', tree: t }), 'treetile');
      const name = label(TREE, t);
      a.title = name + ' · ' + n + (n === 1 ? ' actividad' : ' actividades');
      a.setAttribute('aria-label', a.title);
      add(a, icon('T8 ' + Builds.TREE_ICON[t], 128), el('span', 'count', String(n)));
      treeTiles.appendChild(a);
    });
    return [
      el('h1', null, '¿Qué quieres hacer?'),
      el('h2', null, 'Voy a… (elige la actividad)'), actTiles,
      el('h2', null, 'Tengo… (elige tu rama de arma; el número es cuántas actividades)'), treeTiles,
    ];
  }

  function tree(t) {
    const acts = Builds.byTree(rows, t);
    if (!acts.length) return notFound();
    const out = [
      crumbs([{ text: 'Inicio', href: ROOT }, { text: 'Tengo: ' + label(TREE, t) }]),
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
        add(chip, icon(w.en, 128), el('span', null, bilingual(w.es, w.en)));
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
    const box = el('div', 'comps');
    list.forEach((x) => {
      const a = link(go({ view: 'comp', compId: x.compId }), 'compcard');
      add(a, el('b', null, x.compName),
        el('small', null, x.count + ' builds' + (x.style ? ' · ' + label(STYLE, x.style) : '')),
        weaponStrip(Builds.compWeapons(rows, x.compId), 14));
      box.appendChild(a);
    });
    return [
      crumbs([{ text: 'Inicio', href: ROOT }, { text: 'Voy a: ' + label(CONTENT, c) }]),
      add(el('h1', 'withemblem'), add(el('span', 'emblem small'), activityEmblem(c)), document.createTextNode(label(CONTENT, c) + ': compos')),
      box,
    ];
  }

  // The comp screen: every role as a big weapon icon, grouped by type; the chosen build below.
  function comp(id, index) {
    const c = comps[id];
    if (!c) return notFound();
    const groups = Builds.compRoles(rows, id);
    const order = groups.flatMap((g) => g.rows);
    const r = index === undefined ? order[0] : order.find((x) => x.index === index);
    if (!r) return notFound();
    const roster = el('div', 'roster');
    // Price colour of each build within this comp: green cheapest third, red most expensive.
    const costs = new Map();
    if (prices) {
      order.forEach((x) => costs.set(x, Prices.buildCost(x, prices, priceSettings.city, priceSettings.quality, priceSettings.level)));
      const b = Prices.bands(order.map((x) => costs.get(x).total));
      order.forEach((x, i) => { costs.get(x).band = b[i]; });
    }
    groups.forEach((g) => {
      const grp = add(el('div', 'rgroup cat-' + g.category), el('small', null, label(CATEGORY, g.category) + ' · ' + g.rows.length));
      const icons = el('div', 'ricons');
      g.rows.forEach((x) => {
        const a = link(go({ view: 'build', compId: id, index: x.index }), 'role' + (x === r ? ' on' : ''));
        a.title = x.role + ' · ' + weaponNames(x);
        a.setAttribute('aria-label', a.title);
        if (x === r) a.setAttribute('aria-current', 'true');
        add(a, icon(x.weapon || x.mount, 128));
        if (prices) {
          const cost = costs.get(x);
          a.appendChild(el('span', 'ptag band' + cost.band, '≈ ' + Prices.short(cost.total) + (cost.missing ? '+' : '')));
          a.title += ' · precio estimado ≈ ' + Prices.short(cost.total) + (cost.missing ? ' (faltan precios)' : '');
        }
        icons.appendChild(a);
      });
      roster.appendChild(add(grp, icons));
    });
    return [
      crumbs([{ text: 'Inicio', href: ROOT }, { text: label(CONTENT, c.content), href: go({ view: 'activity', content: c.content }) }, { text: c.name }]),
      el('h1', null, c.name),
      prices ? priceBar() : null,
      roster,
      add(el('section', 'detail cat-' + r.category), ...buildDetail(r)),
    ];
  }

  // In-game inventory layout (bag slot left empty: builds don't set it).
  const GEAR_AREAS = ['bag', 'head', 'cape', 'weapon', 'chest', 'offhand', 'shoes'];
  const CONSUMABLES = ['potion', 'food', 'mount'];
  const ABILITY_ITEMS = ['weapon', 'head', 'chest', 'shoes'];
  // Key letters as the game shows them; the item's active ability key depends on the slot.
  const ABILITY_KEY = { q: 'Q', w: 'W', e: 'E' };
  const ACTIVE_KEY = { head: 'D', chest: 'R', shoes: 'F' };
  const EMPTY_SLOT_ICON = 'https://render.albiononline.com/v1/spell/NONE.png?size=128';
  const ABILITY_LABEL = { q: 'Q', w: 'W', e: 'E', a: 'Activa', p: 'Pasiva' };

  // A square icon cell; its name shows on hover (title) and, on tap, in the caption line.
  // In-game style tooltip (src/tips.js): data/spell-text.json is fetched on first use; until it
  // has loaded, or if it fails, the panel shows only the name.
  let tipData = null;
  let tipLoad = null;
  let tipBox = null;
  let tipAnchor = null;
  function loadTips() {
    if (!tipLoad) {
      tipLoad = fetch('data/spell-text.json', { cache: 'no-cache' })
        .then((res) => (res.ok ? res.json() : null)).then((d) => { tipData = d; }).catch(() => {});
    }
    return tipLoad;
  }
  function hideTip() {
    if (tipBox) tipBox.hidden = true;
    tipAnchor = null;
  }
  function tipLine(parts) {
    const p = el('p');
    if (!parts.length || parts.every((x) => !x.text.trim())) p.className = 'gap';
    parts.forEach((x) => p.appendChild(x.cls ? el('span', 't-' + x.cls, x.text) : document.createTextNode(x.text)));
    return p;
  }
  function fillTip(spec, name) {
    tipBox.textContent = '';
    if (!spec) { tipBox.appendChild(el('h3', null, name)); return; }
    tipBox.appendChild(el('h3', null, spec.en && spec.en !== spec.name ? spec.name + ' · ' + spec.en : spec.name));
    if (spec.sub) tipBox.appendChild(el('div', 'tsub', spec.sub));
    const desc = el('div', 'tdesc');
    spec.lines.forEach((l) => desc.appendChild(tipLine(l)));
    tipBox.appendChild(desc);
    const stats = el('dl', 'tstats');
    spec.stats.forEach((row) => { stats.appendChild(el('dt', null, row[0])); stats.appendChild(el('dd', null, row[1])); });
    tipBox.appendChild(stats);
  }
  function placeTip(anchor) {
    if (window.matchMedia('(max-width: 480px)').matches) { tipBox.style.left = ''; tipBox.style.top = ''; return; }
    const a = anchor.getBoundingClientRect();
    const w = tipBox.offsetWidth;
    const h = tipBox.offsetHeight;
    let left = a.right + 8;
    if (left + w > window.innerWidth - 8) left = Math.max(8, a.left - w - 8);
    const top = Math.max(8, Math.min(a.top, window.innerHeight - h - 8));
    tipBox.style.left = left + 'px';
    tipBox.style.top = top + 'px';
  }
  function showTip(anchor, tip, name) {
    if (!tipBox) {
      tipBox = el('div', 'tip');
      tipBox.setAttribute('role', 'tooltip');
      document.body.appendChild(tipBox);
      document.addEventListener('pointerdown', (ev) => {
        if (tipAnchor && !tipBox.contains(ev.target) && !tipAnchor.contains(ev.target)) hideTip();
      });
      window.addEventListener('scroll', () => { if (!window.matchMedia('(max-width: 480px)').matches) hideTip(); }, { passive: true });
    }
    tipAnchor = anchor;
    const draw = () => {
      if (tipAnchor !== anchor) return;
      fillTip(tipData ? tip() : null, name);
      tipBox.hidden = false;
      placeTip(anchor);
    };
    draw();
    if (!tipData) loadTips().then(draw);
  }

  // The tooltip context of a build's item: its id without tier or enchant, and the level and quality
  // the price bar shows (ZvZ keeps the sheet's tier).
  function tipCtx(r, k) {
    const id = Items.id(r[k]) || '';
    const lvl = Prices.level(r[k], Prices.SHEET_TIER_CONTENT.includes(r.content), priceSettings.level);
    return { item: id.replace(/^T\d_/, '').replace(/@\d$/, ''), level: lvl || Prices.DEFAULT_LEVEL, quality: priceSettings.quality };
  }
  const spellTip = (r, k, id) => () => Tips.render(tipData, id, tipCtx(r, k));
  const consumableTip = (r, k) => () => Tips.render(tipData, tipData.consumables[Items.id(r[k])], { item: null });

  function cell(cls, url, name, caption, tip) {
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
    box.addEventListener('click', () => {
      caption.textContent = name;
      if (tip) showTip(box, tip, name);
    });
    if (tip) {
      box.addEventListener('mouseenter', () => showTip(box, tip, name));
      box.addEventListener('mouseleave', hideTip);
      box.addEventListener('focus', () => showTip(box, tip, name));
      box.addEventListener('blur', hideTip);
    }
    return box;
  }

  // Only ZvZ/CTA sheets set minimum tiers that matter; elsewhere the tier is left out.
  const TIER_CONTENT = ['zvz'];

  function itemName(k, v, showTier) {
    const es = Items.es(v);
    const t = showTier && Items.tierLabel(v);
    const base = Items.parse(v).base;
    return SLOTS[k] + ': ' + (es ? es + ' · ' + base : v) + (t ? ' (tier mínimo ' + t + ')' : '');
  }

  // An equipment slot with the sheet's minimum tier in the corner, like the game's tier mark.
  function gearCell(k, v, caption, showTier, tip) {
    const c = cell('g', Items.icon(v, 128), itemName(k, v, showTier), caption, tip);
    const t = showTier && Items.tierLabel(v);
    if (t) c.appendChild(el('small', 'tier', t));
    return c;
  }

  function gearGrid(r, caption) {
    const grid = el('div', 'gear');
    const showTier = TIER_CONTENT.includes(r.content);
    const twoHanded = r.weapon && !r.offhand && (Weapons.find(r.weapon) || {}).hands === 2;
    GEAR_AREAS.forEach((k) => {
      let c;
      if (r[k]) c = gearCell(k, r[k], caption, showTier);
      else if (k === 'offhand' && twoHanded) c = cell('g ghost', Items.icon(r.weapon, 128), 'Arma a dos manos', caption);
      else { c = el('span', 'g empty'); }
      c.style.gridArea = k;
      grid.appendChild(c);
    });
    const extra = el('div', 'consumables');
    CONSUMABLES.forEach((k) => {
      if (!r[k]) return;
      extra.appendChild(gearCell(k, r[k], caption, showTier, k === 'mount' ? null : consumableTip(r, k)));
    });
    return add(el('div', 'equipment'), add(el('h2', null, 'Equipo'), null), grid, extra.children.length ? extra : null);
  }

  // Link to the site maintainer's Discord profile (opens Discord, with a "Send message" button).
  const DISCORD = 'https://discord.com/users/381849789274390529';
  function discordLink() {
    const a = el('a', null, '@xescugc');
    a.href = DISCORD;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  // Right-hand panel: one line per item with the abilities to pick on it.
  function abilityPanel(r, caption) {
    const ab = Object.assign({}, r.abilities || {});
    // The weapon's E is fixed by the game, so it is filled in for every build.
    const e = r.weapon && Spells.weaponE(Items.id(r.weapon));
    if (e) ab.weapon = Object.assign({}, ab.weapon || {}, { e: e });
    // Game order: Q, W, E, active, passives. "p2" is a plate chest's second passive;
    // a key ending in "_or", "_or2"… is an alternative to the same slot, in order of preference.
    const RANK = ['q', 'w', 'e', 'a', 'p', 'p2'];
    const rank = (k) => {
      const m = /^([a-z]2?)(?:_or(\d*))?$/.exec(k) || [k, k];
      return RANK.indexOf(m[1]) * 10 + (m[2] === undefined ? 0 : 1 + (Number(m[2]) || 0));
    };
    // Slots the item has in game but the sheet gives no ability for show a "?" circle.
    const lines = ABILITY_ITEMS.filter((k) => r[k] && Spells.slots(k, Items.id(r[k])).length);
    if (!lines.length) return null;
    const panel = add(el('div', 'spells'), el('h2', null, 'Habilidades'));
    let anySuggested = false;
    lines.forEach((k) => {
      const have = ab[k] || {};
      const bases = Object.keys(have).map((x) => x.replace(/_or\d*$/, ''));
      const keys = Object.keys(have).concat(Spells.slots(k, Items.id(r[k])).filter((x) => !bases.includes(x)));
      keys.sort((x, y) => rank(x) - rank(y));
      const line = el('div', 'sline');
      line.appendChild(cell('si item', Items.icon(r[k], 128), itemName(k, r[k]), caption));
      line.appendChild(el('span', 'arrow', '›'));
      keys.forEach((key) => {
        const id = have[key];
        const isAlt = /_or\d*$/.test(key);
        const base = key.replace(/_or\d*$/, '').replace(/^p2$/, 'p');
        const letter = base === 'a' ? ACTIVE_KEY[k] : ABILITY_KEY[base];
        const shape = base === 'p' ? ' passive' : '';
        let c;
        const sug = !id && ((r.suggest || {})[k] || {})[key];
        if (sug) {
          // A pick taken from similar public builds, not confirmed by the guild: shown apart.
          anySuggested = true;
          const es = Spells.es(sug) || sug;
          const en = Spells.en(sug);
          c = cell('si sug' + shape, Spells.icon(sug, 128),
            ABILITY_LABEL[base] + ' (sugerida, sin confirmar): ' + (en && en !== es ? es + ' · ' + en : es), caption,
            spellTip(r, k, sug));
          c.appendChild(el('span', 'sugtag', 'SUG'));
        } else if (!id) {
          // The game's empty ability ring with a "?" on it, as an unpicked slot looks in game.
          c = cell('si unknown' + shape, EMPTY_SLOT_ICON,
            ABILITY_LABEL[base] + ': sin datos en la hoja. Si la sabes, hazme ping en Discord: @xescugc', caption);
          c.appendChild(el('span', 'q', '?'));
        } else {
          const es = Spells.es(id) || id;
          const en = Spells.en(id);
          const alt = isAlt ? ' (alternativa)' : '';
          const name = ABILITY_LABEL[base] + alt + ': ' + (en && en !== es ? es + ' · ' + en : es);
          c = cell('si' + shape + (isAlt ? ' alt' : ''), Spells.icon(id, 128), name, caption, spellTip(r, k, id));
        }
        if (letter) c.appendChild(el('small', null, letter));
        line.appendChild(c);
      });
      panel.appendChild(line);
    });
    if (anySuggested) {
      const note = el('p', 'sugnote', 'Las marcadas SUG son sugerencias sacadas de builds públicas con los mismos ' +
        'objetos: la guild aún no las ha confirmado. Si sabes cuáles son, hazme ping en Discord: ');
      note.appendChild(discordLink());
      panel.appendChild(note);
    }
    return panel;
  }

  function spellsText(sp) {
    return Object.keys(SPELL_SLOTS).filter((k) => sp[k]).map((k) =>
      SPELL_SLOTS[k] + ' ' + Object.keys(sp[k]).map((s) => s.toUpperCase() + sp[k][s]).join(' ')
    ).join(' · ');
  }

  function buildDetail(r) {
    const head = el('h2', 'buildname', r.role);
    // Coloured like the roster group (role) and like the weapon tree's element.
    head.appendChild(el('span', 'badge role-' + r.category, label(CATEGORY, r.category)));
    head.appendChild(el('span', 'badge tree-' + String(r.tree || '').toLowerCase().replace(/[^a-z]+/g, '-'), label(TREE, r.tree)));
    const out = [
      head,
      el('p', 'pad muted', weaponNames(r)),
    ];
    const caption = el('p', 'caption muted', 'Pasa el ratón o toca un icono para ver su nombre; en habilidades, comida y pociones, también qué hace (como en el juego).' +
      (TIER_CONTENT.includes(r.content) ? ' El número en la esquina es el tier mínimo que pide la CTA (T9 = equivalente, p. ej. 8.1).' : ''));
    out.push(add(el('div', 'loadout'), gearGrid(r, caption), abilityPanel(r, caption)), caption);
    if (r.spells && !r.abilities) out.push(add(el('p', 'extra'), el('b', null, 'Habilidades: '), document.createTextNode(spellsText(r.spells))));
    if (r.swaps && r.swaps.length) {
      const p = add(el('div', 'extra'), el('b', null, 'Cambios / alternativas'));
      const chips = el('div', 'chips');
      r.swaps.forEach((s) => {
        const chip = add(el('span', 'chip'), icon(s, 128), el('span', null, Items.es(s) || s));
        chip.title = s;
        chips.appendChild(chip);
      });
      out.push(add(p, chips));
    }
    if (r.notes) out.push(el('p', 'extra muted', r.notes));
    out.push(exportPanel(r));
    if (prices) out.push(priceSection(r));
    return out;
  }

  // "Copy for the game": the loadout JSON the game's Loadouts window (L) accepts when pasted.
  function exportPanel(r) {
    const opts = Loadout.defaults(r);
    const box = add(el('div', 'export'), el('h2', null, 'Exportar al juego'));
    const extras = el('div', 'xopts');
    [['bottles', Loadout.BOTTLES + ' × Energía embotellada (para la sobrecarga)'],
      ['hammer', 'Martillo de asedio T6'],
      ['swiftclaw', 'Garrapresta (montura)']].forEach(([k, text]) => {
      const lab = el('label');
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = opts[k];
      cb.addEventListener('change', () => { opts[k] = cb.checked; });
      extras.appendChild(add(lab, cb, document.createTextNode(' ' + text)));
    });
    box.appendChild(extras);
    // With prices loaded the copy uses each item's cheapest equivalent version; without, the highest tier.
    const btn = el('button', 'copy', prices ? 'Copiar la versión más barata (' + priceSettings.city + ')' : 'Copiar para el juego');
    btn.type = 'button';
    const msg = el('span', 'muted');
    const manual = el('textarea', 'manual');
    manual.hidden = true;
    manual.readOnly = true;
    btn.addEventListener('click', async () => {
      const chosen = {};
      if (prices) {
        Prices.buildCost(r, prices, priceSettings.city, priceSettings.quality, priceSettings.level).slots
          .forEach((s) => { if (s.choice) chosen[s.slot] = s.choice.id; });
      }
      const text = JSON.stringify(Loadout.build(r, chosen, Object.assign({ quality: priceSettings.quality, level: priceSettings.level }, opts)));
      copyOut(text, 'Copiado. En el juego abre los equipamientos (Loadouts, tecla L) y pégalo.');
    });
    // Plain text of the build (items and abilities), e.g. for a video description.
    const txtBtn = el('button', 'copy', 'Copiar como texto');
    txtBtn.type = 'button';
    // Names in English, Spanish or both; the choice is kept in this browser.
    const lang = el('select');
    lang.title = 'Idioma de los nombres';
    [['both', 'Inglés + español'], ['en', 'Inglés'], ['es', 'Español']].forEach(([v, t]) => {
      const o = el('option', null, t);
      o.value = v;
      lang.appendChild(o);
    });
    try { lang.value = localStorage.getItem('textLang') || 'both'; } catch (e) { lang.value = 'both'; }
    lang.addEventListener('change', () => { try { localStorage.setItem('textLang', lang.value); } catch (e) { /* private mode */ } });
    txtBtn.addEventListener('click', () => copyOut(Loadout.text(r, lang.value), 'Copiado como texto: pégalo donde quieras (p. ej. la descripción de un vídeo).'));
    async function copyOut(text, done) {
      try {
        await navigator.clipboard.writeText(text);
        manual.hidden = true;
        msg.textContent = done;
      } catch (e) {
        manual.value = text;
        manual.hidden = false;
        manual.select();
        msg.textContent = 'No se pudo copiar solo: copia el texto de abajo (Ctrl+C).';
      }
    }
    box.appendChild(add(el('div', 'xrow'), btn, add(el('span', 'txtcopy'), txtBtn, lang), msg));
    box.appendChild(manual);
    box.appendChild(el('p', 'muted', (prices
      ? 'Copia cada objeto en su versión equivalente más barata en ' + priceSettings.city + ' (la de «Precio estimado»), con la calidad elegida arriba'
      : 'Sin precios cargados: copia cada objeto en su tier más alto equivalente, con la calidad elegida arriba') +
      ', y las habilidades que sabemos (también las sugeridas SUG). Las que faltan las eliges en el juego.'));
    return box;
  }

  // 9 -> "8.1 (= 7.2 = 6.3)": a tier equivalent and the versions that match it.
  function levelLabel(l) {
    const v = [8, 7, 6].filter((t) => l - t >= 0 && l - t <= 4).map((t) => t + '.' + (l - t));
    return v[0] + (v.length > 1 ? ' (= ' + v.slice(1).join(' = ') + ')' : '');
  }

  // City, quality and tier the prices are estimated for; kept in this browser.
  function priceBar() {
    const bar = el('div', 'pricebar');
    const city = el('select');
    Prices.CITIES.forEach((c) => { const o = el('option', null, c); o.value = c; city.appendChild(o); });
    city.value = priceSettings.city;
    const quality = el('select');
    Prices.QUALITIES.forEach((q, i) => {
      const o = el('option', null, q + (i < 4 ? ' o mejor' : '')); o.value = String(i + 1); quality.appendChild(o);
    });
    quality.value = String(priceSettings.quality);
    // Tier equivalent for builds whose sheet gives none (ZvZ keeps the sheet's minimum).
    const tier = el('select');
    Prices.LEVELS.forEach((l) => {
      const o = el('option', null, levelLabel(l)); o.value = String(l); tier.appendChild(o);
    });
    tier.value = String(priceSettings.level);
    tier.title = 'Para las builds sin tier en la hoja. ZvZ usa el tier mínimo de su hoja.';
    const change = () => {
      priceSettings.city = city.value;
      priceSettings.quality = Number(quality.value);
      priceSettings.level = Number(tier.value);
      try { localStorage.setItem(PRICE_KEY, JSON.stringify(priceSettings)); } catch (e) { /* not kept */ }
      render();
    };
    city.addEventListener('change', change);
    quality.addEventListener('change', change);
    tier.addEventListener('change', change);
    // Each label stays on the line of its menu when the bar wraps on a phone.
    const pair = (text, sel) => add(el('label', 'pbpair'), el('span', null, text), sel);
    return add(bar, pair('Precios estimados en', city), pair('calidad', quality), pair('tier', tier));
  }

  // Each item at its cheapest equivalent version, with where the estimate comes from.
  function priceSection(r) {
    const cost = Prices.buildCost(r, prices, priceSettings.city, priceSettings.quality, priceSettings.level);
    const sec = el('div', 'prices');
    const h = el('h2', null, 'Precio estimado ');
    h.appendChild(el('span', 'ptotal', '≈ ' + Prices.short(cost.total) + (cost.missing ? ' + ' + cost.missing + ' sin precio' : '')));
    sec.appendChild(h);
    sec.appendChild(el('p', 'muted', 'Es una estimación, no un precio exacto: media de las ventas más recientes en ' +
      priceSettings.city + ' (calidad ' + Prices.QUALITIES[priceSettings.quality - 1].toLowerCase() +
      (priceSettings.quality < 5 ? ' o mejor' : '') + ') o, si no hay ventas, lo que hay en venta. Para cada objeto se elige ' +
      'la versión equivalente más barata (p. ej. 8.0 = 7.1 = 6.2 = 5.3). Datos del Albion Online Data Project, ' +
      'actualizados ' + (prices.updated || '').slice(0, 10) + '.'));
    const list = el('div', 'plist');
    cost.slots.forEach((s) => {
      const row = el('div', 'prow');
      const ch = s.choice;
      const img = el('img'); img.loading = 'lazy'; img.alt = '';
      img.src = 'https://render.albiononline.com/v1/item/' + (ch ? ch.id : s.ids[0]) + '.png?size=64';
      img.addEventListener('error', () => { img.hidden = true; });
      row.appendChild(img);
      const name = el('div', 'pname');
      name.appendChild(el('span', null, SLOTS[s.slot] + ': ' + (Items.es(r[s.slot]) || r[s.slot]) + (s.qty > 1 ? ' ×' + s.qty : '')));
      const v = ch ? Prices.version(ch.id) : '';
      const bits = [];
      if (v && s.ids.length > 1) bits.push('versión ' + v);
      if (ch && ch.city !== priceSettings.city) bits.push('en ' + ch.city + ' (sin datos en ' + priceSettings.city + ')');
      if (ch && s.qty > 1) bits.push('≈ ' + Prices.short(ch.unit) + ' cada una');
      if (ch && ch.source === 'listed') bits.push('precio en venta ahora');
      else if (ch && ch.age > 7) bits.push('última venta hace ' + ch.age + ' días');
      if (bits.length) name.appendChild(el('small', 'muted', bits.join(' · ')));
      row.appendChild(name);
      row.appendChild(el('span', 'pval' + (ch ? '' : ' none'), ch ? '≈ ' + Prices.short(ch.price) : 'sin precio'));
      list.appendChild(row);
    });
    sec.appendChild(list);
    return sec;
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
    history.replaceState(null, '', go(s));
    shownKey = addressKey(); // typing changed the address, not the screen
    const found = Builds.search(rows, s.q, s.filters);
    $('#status').textContent = found.length + ' de ' + rows.length + ' builds';
    $('#results').replaceChildren(...found.map((r) => buildRow(r, true)));
  }

  function fillSelect(id, values, map) {
    const s = $(id);
    values.forEach((v) => { const o = el('option', null, label(map || {}, v)); o.value = v; s.appendChild(o); });
  }

  // "Copiar enlace": copies the address with its preview page (see syncAddress), so the link
  // shows this screen in Discord whatever the person's address bar shows.
  function shareButton(route) {
    const what = { build: ' de la build', comp: ' de la compo' }[route.view] || '';
    const btn = el('button', 'sharelink');
    btn.type = 'button';
    // Share icon (three joined dots), built as SVG nodes.
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    [['line', { x1: 8.6, y1: 10.7, x2: 15.4, y2: 6.3 }], ['line', { x1: 8.6, y1: 13.3, x2: 15.4, y2: 17.7 }],
      ['circle', { cx: 18, cy: 5, r: 3 }], ['circle', { cx: 6, cy: 12, r: 3 }], ['circle', { cx: 18, cy: 19, r: 3 }]]
      .forEach(([tag, attrs]) => {
        const n = document.createElementNS(NS, tag);
        Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k]));
        svg.appendChild(n);
      });
    const txt = el('span', null, 'Copiar enlace' + what);
    btn.appendChild(svg);
    btn.appendChild(txt);
    btn.title = 'Pégalo en Discord: se verá con su imagen';
    btn.addEventListener('click', async () => {
      const url = location.href;
      try {
        await navigator.clipboard.writeText(url);
        txt.textContent = '¡Enlace copiado! Pégalo en Discord';
        btn.classList.add('done');
        setTimeout(() => { txt.textContent = 'Copiar enlace' + what; btn.classList.remove('done'); }, 2500);
      } catch (e) {
        window.prompt('Copia el enlace:', url);
      }
    });
    return btn;
  }

  // ---- routing -----------------------------------------------------------

  // Set by Back/Forward: the screen goes back to where it was instead of to the build's gear.
  let fromHistory = false;

  function render() {
    const restore = fromHistory;
    fromHistory = false;
    if (shownKey !== null) scrolls[shownKey] = window.scrollY;
    const before = shownRoute;
    const route = currentRoute();
    syncAddress(route);
    shownKey = addressKey();
    shownRoute = route;
    const sameComp = before && route.compId && before.compId === route.compId &&
      ['comp', 'build'].includes(before.view) && ['comp', 'build'].includes(route.view);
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
      case 'build': view = comp(route.compId, route.index); break;
      case 'matrix': view = matrixView(); break;
      case 'notfound': view = notFound(); break;
      default: view = home();
    }
    $('#app').replaceChildren(...view);
    if (previews.has(Share.name(route))) {
      const h = route.view === 'build' ? $('#app .buildname') : $('#app h1');
      if (h) h.parentNode.insertBefore(shareButton(route), h.nextSibling);
    }
    // Opening a build shows its gear; Back/Forward returns to the saved position.
    const detail = route.view === 'build' && $('#app .detail');
    if (detail && !(restore && scrolls[shownKey] !== undefined)) {
      const smooth = sameComp && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      detail.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    } else if (!sameComp) window.scrollTo(0, scrolls[shownKey] || 0);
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
    previews = new Set(Share.pages(data).map((p) => p.name));
    // Header links as full addresses too, so a copied "Inicio" is the clean site address.
    [['.brand', ROOT], ['#nav-home', ROOT], ['#nav-search', go({ view: 'search', q: '', filters: {} })], ['#nav-matrix', go({ view: 'matrix' })]]
      .forEach(([sel, href]) => { const a = $(sel); if (a) a.href = href; });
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
    // Prices are extra: the page shows without them and redraws when they arrive.
    fetch('data/prices.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((p) => { if (p && p.items) { prices = p; render(); } })
      .catch(() => { /* no prices */ });
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // Back/Forward fire popstate; an old "#/…" link typed or clicked fires hashchange.
    const onNav = () => { if (addressKey() !== shownKey) { fromHistory = true; render(); } };
    window.addEventListener('hashchange', onNav);
    window.addEventListener('popstate', onNav);
    // In-site links carry clean addresses (see go): a plain click shows the screen without reloading.
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
      if (!a.href.startsWith(ROOT)) return;
      const u = new URL(a.href);
      if (/\.[a-z0-9]+$/i.test(u.pathname) && !/index\.html$/.test(u.pathname)) return; // a file, not a screen
      e.preventDefault();
      if (u.href === location.href) return;
      history.pushState(null, '', u.href);
      render();
    });
    render();
  }

  init();
})();
