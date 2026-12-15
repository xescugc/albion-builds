# Guild Builds Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static GitHub Pages site where anyone in the guild can search the guild's comp builds (role, weapon, armor, cape, food, potion) by Spanish or English name, weapon tree, content type and comp.

**Architecture:** Vanilla JS, no build step, no dependencies. Two UMD modules (`src/aliases.js`, `src/builds.js`) hold all the logic and are unit-tested in Node with the built-in `node:test`. The page (`index.html` + `src/app.js`) only fetches `data/builds.json`, validates it, and renders it. Build data is transcribed by hand from the guild's build images into `data/builds.json`; a test validates that file so a bad entry fails `npm test` before it ships.

**Tech Stack:** HTML/CSS/ES2020, Node 24 (`node --test`, already installed), git + `gh` CLI (logged in as `xescugc`), GitHub Pages (deploy from `main` branch root).

---

## Scope and decisions

- **This plan = builds search only.** The roster analyzer from the handoff (fill rates from Discord exports, PVE demand, "my fit") is **Plan 2**, written after this ships and the Discord exports are collected. It will be added as a second view to the same repo and reuse `src/aliases.js`.
- **Data privacy split.** GitHub Pages sites are public. Build sheets go in the repo (`data/builds.json`). Discord exports (member names) never go in the repo; Plan 2 loads them in-browser only.
- **Repo location (assumption, user may change):** `/home/xescugc/repos/albion-guild-builds`, GitHub repo `xescugc/albion-guild-builds`. Free GitHub Pages requires a **public** repo.
- **Unknown aliases:** `PASILLO` and `ARBOL` map to tree `?` until the user says what they are.
- **Shareable links:** search and filters are stored in the URL hash (`#q=juradores&tree=Mace`) so a build can be linked in Discord.

## File structure

```
albion-guild-builds/
  index.html              page shell: search box, 4 filter selects, results grid
  style.css               dark theme, role colours from the guild sheet legend
  package.json            only "test": "node --test"
  README.md               how to add builds, run tests, preview locally
  data/builds.json        THE build data (hand-transcribed from images)
  src/aliases.js          Spanish/English weapon names -> {en, tree}; normalize()
  src/builds.js           validate(), flatten(), search(), facets()
  src/app.js              DOM only: fetch, render cards, URL-hash state
  test/aliases.test.js
  test/builds.test.js
  test/data.test.js       validates the real data/builds.json
  test/fixtures/sample.json
```

## Data format (`data/builds.json`)

```json
{
  "version": 1,
  "updated": "2026-12-15",
  "comps": [
    {
      "id": "zvz-kite-s35",
      "name": "BUILDS ZVZ COMPO KITE S35",
      "content": "zvz",
      "style": "kite",
      "builds": [
        {
          "role": "JURADORES",
          "category": "support",
          "party": [1],
          "weapon": "Oathkeepers",
          "offhand": null,
          "head": "Judicator Helmet",
          "chest": "Cleric Robe",
          "shoes": "Royal Sandals",
          "cape": "Lymhurst Cape",
          "food": "Beef Stew",
          "potion": "Resistance Potion",
          "mount": null,
          "swaps": ["Morgana Cape"],
          "notes": "Free text from the sheet",
          "verify": ["cape"]
        }
      ]
    }
  ]
}
```

- `role`: exactly as written on the sheet (Spanish). Its English name and tree are derived by `aliases.js`.
- `category`: one of `caller, tank, support, debuff, dps, healer, mount, scout, looter` (the ZvZ sheet's colour legend: cyan, blue, yellow, orange, red, green, magenta; `scout` and `looter` for PVE sheets).
- `content`: free lowercase tag, e.g. `zvz`, `static`, `group-dungeon`, `ava-roads`, `world-boss`, `ava-raid`, `tracking`.
- `style`: `kite`, `brawl`, `melee-clap`, `bomb`, or `""` for PVE.
- `verify`: item fields identified from an icon with no text; the page shows a "verify" tag on them.
- Item values are English in-game names. The example values above are illustrative; real values come from the images.

---

### Task 0: Scaffold the repo

**Files:**
- Create: `/home/xescugc/repos/albion-guild-builds/package.json`
- Create: `/home/xescugc/repos/albion-guild-builds/README.md`

- [ ] **Step 1: Create the directory and init git**

```bash
mkdir -p /home/xescugc/repos/albion-guild-builds/{src,data,test/fixtures}
cd /home/xescugc/repos/albion-guild-builds
git init -b main
```

Expected: `Initialized empty Git repository in /home/xescugc/repos/albion-guild-builds/.git/`

- [ ] **Step 2: Write `package.json`**

```json
{
  "name": "albion-guild-builds",
  "private": true,
  "description": "Search the guild's Albion Online comp builds",
  "scripts": {
    "test": "node --test",
    "serve": "python3 -m http.server 8000"
  }
}
```

- [ ] **Step 3: Write `README.md`**

````markdown
# Albion guild builds

Search the guild's comp builds by role, weapon (Spanish or English), tree, content and comp.

## Add or change builds

1. Edit `data/builds.json` (format described in the plan / see existing entries).
2. Run `npm test` — it validates the data file.
3. Preview with `npm run serve` and open http://localhost:8000
4. Commit and push; GitHub Pages updates in about a minute.

## Search tips

- Spanish or English: `juradores`, `maracas` and `oathkeepers` all find the same build.
- Short aliases work as exact matches: `sc` (Shadowcaller), `ga` (Great Arcane), `mp` (Mistpiercer).
- Several words must all match: `demon armor`.
- The URL keeps your search, so you can paste it in Discord.
````

- [ ] **Step 4: Commit**

```bash
git add package.json README.md
git commit -m "chore: scaffold guild builds site"
```

---

### Task 1: Alias table and name resolution (`src/aliases.js`)

**Files:**
- Create: `src/aliases.js`
- Test: `test/aliases.test.js`

- [ ] **Step 1: Write the failing test**

`test/aliases.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const Aliases = require('../src/aliases');

test('normalize strips accents, case and extra spaces', () => {
  assert.equal(Aliases.normalize('ÍNCUBO'), 'incubo');
  assert.equal(Aliases.normalize('  GUADAÑA   DE ALMAS '), 'guadana de almas');
  assert.equal(Aliases.normalize(null), '');
});

test('resolve finds the weapon inside a sheet role label', () => {
  assert.deepEqual(pick(Aliases.resolve('Lecho (Demon Deff)')), { en: 'Bedrock Mace', tree: 'Mace' });
  assert.deepEqual(pick(Aliases.resolve('MAZA 1H (Caller)')), { en: 'Mace', tree: 'Mace' });
  assert.deepEqual(pick(Aliases.resolve('JURADORES')), { en: 'Oathkeepers', tree: 'Mace' });
});

test('resolve prefers the longest alias', () => {
  assert.equal(Aliases.resolve('HOJ/GOLEM').en, 'Golem / Hand of Justice');
  assert.equal(Aliases.resolve('GUADAÑA INFERNAL').en, 'Infernal Scythe');
  assert.equal(Aliases.resolve('MALDI DE VIDA').en, 'Lifecurse Staff');
});

test('resolve only matches whole words', () => {
  assert.equal(Aliases.resolve('GALATINAS').en, 'Galatine Pair');
  assert.equal(Aliases.resolve('MISTPIERCER').en, 'Mistpiercer');
  assert.equal(Aliases.resolve('nothing here'), null);
});

test('English names resolve too', () => {
  assert.equal(Aliases.resolve('Oathkeepers').tree, 'Mace');
  assert.equal(Aliases.resolve('Heavy Mace').en, 'Heavy Mace');
});

test('unknown sheet terms resolve to tree "?"', () => {
  assert.equal(Aliases.resolve('PASILLO').tree, '?');
  assert.equal(Aliases.resolve('ARBOL').tree, '?');
});

test('lookup is an exact alias match', () => {
  assert.equal(Aliases.lookup('maracas').en, 'Oathkeepers');
  assert.equal(Aliases.lookup('SC').en, 'Shadowcaller');
  assert.equal(Aliases.lookup('mar'), null);
});

function pick(e) {
  return e && { en: e.en, tree: e.tree };
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `Cannot find module '../src/aliases'`

- [ ] **Step 3: Write the implementation**

`src/aliases.js`:

```js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Aliases = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // [sheet aliases (Spanish/slang), English name, tree]
  const TABLE = [
    [['GOLEM', 'HOJ/GOLEM'], 'Golem / Hand of Justice', 'Hammer'],
    [['MANO JUSTICIA'], 'Hand of Justice', 'Hammer'],
    [['MARTILLO LARGO'], 'Polehammer', 'Hammer'],
    [['MARTILLO CRISTAL'], 'Crystal Hammer', 'Hammer'],
    [['GRAN MARTILLO'], 'Great Hammer', 'Hammer'],
    [['MARTILLO 1H'], 'Hammer', 'Hammer'],
    [['MARTILLOS DE FORJA'], 'Forge Hammers', 'Hammer'],
    [['GUARDABOSQUES'], 'Grovekeeper', 'Hammer'],
    [['MAZA 1H'], 'Mace', 'Mace'],
    [['MAZA PESADA'], 'Heavy Mace', 'Mace'],
    [['MONARCA'], 'Dreadstorm Monarch', 'Mace'],
    [['LECHO'], 'Bedrock Mace', 'Mace'],
    [['JURADORES', 'MARACAS'], 'Oathkeepers', 'Mace'],
    [['INCUBO'], 'Incubus Mace', 'Mace'],
    [['CAMLANN'], 'Camlann Mace', 'Mace'],
    [['GRAN ARCANO', 'GA'], 'Great Arcane Staff', 'Arcane'],
    [['ARCANO 1H'], 'Arcane Staff', 'Arcane'],
    [['OCULTO'], 'Occult Staff', 'Arcane'],
    [['LOCUS'], 'Malevolent Locus', 'Arcane'],
    [['ENIGMATICO'], 'Enigmatic Staff', 'Arcane'],
    [['CANCION'], 'Evensong', 'Arcane'],
    [['BRUJERIA'], 'Witchwork Staff', 'Arcane'],
    [['EXALTADO'], 'Exalted Staff', 'Holy'],
    [['SANTIFICADOR', 'SANTI'], 'Hallowfall', 'Holy'],
    [['CAIDO'], 'Fallen Staff', 'Holy'],
    [['REDENCION'], 'Redemption Staff', 'Holy'],
    [['INFORTUNIO'], 'Blight Staff', 'Nature'],
    [['DESENFRENADO'], 'Rampant Staff', 'Nature'],
    [['NATURE 1H'], 'Nature Staff', 'Nature'],
    [['SALVAJE'], 'Wild Staff', 'Nature'],
    [['MALDICIONES'], 'Cursed artifact staff', 'Cursed'],
    [['MALDI VIDA', 'MALDI DE VIDA'], 'Lifecurse Staff', 'Cursed'],
    [['PUTREFACTO', 'PUTRE'], 'Rotcaller Staff', 'Cursed'],
    [['INVOCADOR OSCURO', 'SC', 'SHADOW'], 'Shadowcaller', 'Cursed'],
    [['PRISMA', 'PERMA'], 'Permafrost Prism', 'Frost'],
    [['CARAMBANOS', 'ICICLE'], 'Icicle Staff', 'Frost'],
    [['GB HIELO'], 'Great Frost Staff', 'Frost'],
    [['ARTICO'], 'Arctic Staff', 'Frost'],
    [['AZUFRE'], 'Brimstone Staff', 'Fire'],
    [['INFERNAL'], 'Infernal Staff', 'Fire'],
    [['FLAMI', 'BLAZING'], 'Blazing Staff', 'Fire'],
    [['FUEGO INCONTROLABLE'], 'Wildfire Staff', 'Fire'],
    [['CAZA ESPIRITUS', 'CAZAPE'], 'Spirithunter', 'Spear'],
    [['GUJA FISURANTE', 'GUJA CRISTAL'], 'Rift Glaive', 'Spear'],
    [['ROMPEREINOS', 'ROMPE'], 'Realmbreaker', 'Axe'],
    [['ALABARDA'], 'Halberd', 'Axe'],
    [['GUADANA INFERNAL'], 'Infernal Scythe', 'Axe'],
    [['PATAS DE OSO'], 'Bear Paws', 'Axe'],
    [['GALATINAS'], 'Galatine Pair', 'Sword'],
    [['TALLADA'], 'Carving Sword', 'Sword'],
    [['PUAS'], 'Spiked Gauntlets', 'War Gloves'],
    [['ARCO LARGO'], 'Longbow', 'Bow'],
    [['LAMENTACIONES', 'LAMENTA'], 'Wailing Bow', 'Bow'],
    [['BADON'], 'Bow of Badon', 'Bow'],
    [['MISTPIERCER', 'PALOMA', 'MP', 'PIERCE'], 'Mistpiercer', 'Bow'],
    [['SUSURRANTE'], 'Whispering Bow', 'Bow'],
    [['ENRAIZADO'], 'Rootbound Staff', 'Shapeshifter'],
    [['MONJE NEGRO'], 'Black Monk Stave', 'Quarterstaff'],
    [['GUADANA DE ALMAS'], 'Soulscythe', 'Quarterstaff'],
    [['AGUILA'], 'Battle Eagle', 'Mount'],
    [['CHARIOT'], 'Chariot', 'Mount'],
    [['PASILLO'], 'Pasillo (unknown)', '?'],
    [['ARBOL'], 'Arbol (unknown)', '?'],
    [['TANK', 'TANQUE'], 'Tank', 'Generic'],
    [['HEAL', 'HEALER', 'HITLER'], 'Healer', 'Generic'],
    [['DPS'], 'DPS', 'Generic'],
  ];

  function normalize(s) {
    return String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }

  // One entry per alias (Spanish aliases + the English name), longest first.
  const ENTRIES = [];
  TABLE.forEach(function (row) {
    const en = row[1];
    const tree = row[2];
    row[0].concat([en]).forEach(function (a) {
      const alias = normalize(a);
      ENTRIES.push({
        alias: alias,
        en: en,
        tree: tree,
        re: new RegExp('(^|[^a-z0-9])' + escapeRe(alias) + '($|[^a-z0-9])'),
      });
    });
  });
  ENTRIES.sort(function (a, b) { return b.alias.length - a.alias.length; });

  function strip(e) {
    return e ? { alias: e.alias, en: e.en, tree: e.tree } : null;
  }

  // Finds the longest alias appearing as whole words inside `text`.
  function resolve(text) {
    const t = normalize(text);
    if (!t) return null;
    return strip(ENTRIES.find(function (e) { return e.re.test(t); }));
  }

  // Exact alias match (used for search queries).
  function lookup(text) {
    const t = normalize(text);
    return strip(ENTRIES.find(function (e) { return e.alias === t; }));
  }

  return { normalize: normalize, resolve: resolve, lookup: lookup, TABLE: TABLE };
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: all 7 tests in `aliases.test.js` PASS.

- [ ] **Step 5: Commit**

```bash
git add src/aliases.js test/aliases.test.js
git commit -m "feat: Spanish/English weapon alias resolution"
```

---

### Task 2: Data validation (`src/builds.js` — `validate`)

**Files:**
- Create: `src/builds.js`
- Create: `test/fixtures/sample.json`
- Test: `test/builds.test.js`

- [ ] **Step 1: Write the fixture**

`test/fixtures/sample.json` (test-only data, not real guild builds):

```json
{
  "version": 1,
  "updated": "2026-12-15",
  "comps": [
    {
      "id": "zvz-kite-test",
      "name": "TEST ZVZ KITE",
      "content": "zvz",
      "style": "kite",
      "builds": [
        {
          "role": "JURADORES",
          "category": "support",
          "party": [1],
          "weapon": "Oathkeepers",
          "head": "Judicator Helmet",
          "chest": "Cleric Robe",
          "shoes": "Royal Sandals",
          "cape": "Lymhurst Cape",
          "food": "Beef Stew",
          "potion": "Resistance Potion",
          "verify": ["cape"]
        },
        { "role": "Lecho (Demon Deff)", "category": "tank", "party": [1, 2], "weapon": "Bedrock Mace", "chest": "Demon Armor" },
        { "role": "GA", "category": "support", "party": [2], "weapon": "Great Arcane Staff" }
      ]
    },
    {
      "id": "pve-static-test",
      "name": "TEST STATIC",
      "content": "static",
      "style": "",
      "builds": [
        { "role": "SHADOW", "category": "dps", "weapon": "Shadowcaller", "head": "Scholar Cowl" },
        { "role": "Tank", "category": "tank", "weapon": "Incubus Mace" }
      ]
    }
  ]
}
```

- [ ] **Step 2: Write the failing test**

`test/builds.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const Builds = require('../src/builds');
const sample = require('./fixtures/sample.json');

const clone = (o) => JSON.parse(JSON.stringify(o));

test('validate accepts the sample data', () => {
  assert.deepEqual(Builds.validate(sample), []);
});

test('validate accepts an empty comps list', () => {
  assert.deepEqual(Builds.validate({ version: 1, comps: [] }), []);
});

test('validate rejects data without comps', () => {
  assert.deepEqual(Builds.validate({}), ['data.comps must be an array']);
});

test('validate reports duplicate comp ids', () => {
  const d = clone(sample);
  d.comps[1].id = d.comps[0].id;
  assert.ok(Builds.validate(d).some((e) => e.includes('duplicate id "zvz-kite-test"')));
});

test('validate reports bad build fields', () => {
  const d = clone(sample);
  d.comps[0].builds[0].category = 'healz';
  d.comps[0].builds[0].verify = ['hat'];
  delete d.comps[0].builds[1].weapon;
  d.comps[0].builds[2].party = ['1'];
  const errors = Builds.validate(d);
  assert.ok(errors.some((e) => e.startsWith('comps[0].builds[0]: category must be one of')));
  assert.ok(errors.includes('comps[0].builds[0]: verify field "hat" is not an item field'));
  assert.ok(errors.includes('comps[0].builds[1]: needs a weapon or a mount'));
  assert.ok(errors.includes('comps[0].builds[2]: party must be an array of integers'));
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `Cannot find module '../src/builds'`

- [ ] **Step 4: Write the implementation**

`src/builds.js`:

```js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aliases'));
  else root.Builds = factory(root.Aliases);
})(typeof self !== 'undefined' ? self : this, function (Aliases) {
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

  return { validate: validate, CATEGORIES: CATEGORIES, ITEM_FIELDS: ITEM_FIELDS };
});
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: all tests PASS (7 aliases + 5 builds).

- [ ] **Step 6: Commit**

```bash
git add src/builds.js test/builds.test.js test/fixtures/sample.json
git commit -m "feat: validate build data"
```

---

### Task 3: Flatten, search and facets (`src/builds.js`)

**Files:**
- Modify: `src/builds.js` (add `flatten`, `search`, `facets`; extend the returned object)
- Test: `test/builds.test.js` (append)

- [ ] **Step 1: Append the failing tests to `test/builds.test.js`**

```js
const rows = Builds.flatten(sample);
const roles = (list) => list.map((r) => r.role);

test('flatten gives one row per build with comp info and English name/tree', () => {
  assert.equal(rows.length, 5);
  const j = rows[0];
  assert.equal(j.role, 'JURADORES');
  assert.equal(j.en, 'Oathkeepers');
  assert.equal(j.tree, 'Mace');
  assert.equal(j.compName, 'TEST ZVZ KITE');
  assert.equal(j.content, 'zvz');
  assert.equal(j.style, 'kite');
});

test('flatten uses the weapon when the role is generic', () => {
  const tank = rows.find((r) => r.role === 'Tank');
  assert.equal(tank.en, 'Incubus Mace');
  assert.equal(tank.tree, 'Mace');
});

test('search by Spanish slang, English name or accented spelling', () => {
  assert.deepEqual(roles(Builds.search(rows, 'maracas')), ['JURADORES']);
  assert.deepEqual(roles(Builds.search(rows, 'oathkeepers')), ['JURADORES']);
  assert.deepEqual(roles(Builds.search(rows, 'JURÁDORES')), ['JURADORES']);
});

test('short aliases match only their weapon', () => {
  assert.deepEqual(roles(Builds.search(rows, 'sc')), ['SHADOW']);
  assert.deepEqual(roles(Builds.search(rows, 'ga')), ['GA']);
});

test('a tree name finds the whole tree', () => {
  assert.deepEqual(roles(Builds.search(rows, 'mace')), ['JURADORES', 'Lecho (Demon Deff)', 'Tank']);
});

test('free text matches items, all words required', () => {
  assert.deepEqual(roles(Builds.search(rows, 'judicator')), ['JURADORES']);
  assert.deepEqual(roles(Builds.search(rows, 'demon armor')), ['Lecho (Demon Deff)']);
  assert.deepEqual(roles(Builds.search(rows, 'demon robe')), []);
});

test('filters combine with the query', () => {
  assert.equal(Builds.search(rows, '', { content: 'static' }).length, 2);
  assert.deepEqual(roles(Builds.search(rows, '', { category: 'tank', content: 'zvz' })), ['Lecho (Demon Deff)']);
  assert.deepEqual(roles(Builds.search(rows, 'mace', { style: 'kite' })), ['JURADORES', 'Lecho (Demon Deff)']);
  assert.equal(Builds.search(rows, '', {}).length, 5);
});

test('facets list the distinct filter values, sorted', () => {
  const f = Builds.facets(rows);
  assert.deepEqual(f.content, ['static', 'zvz']);
  assert.deepEqual(f.style, ['kite']);
  assert.deepEqual(f.category, ['dps', 'support', 'tank']);
  assert.deepEqual(f.tree, ['Arcane', 'Cursed', 'Mace']);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `Builds.flatten is not a function`

- [ ] **Step 3: Implement — add these functions to `src/builds.js` above the `return`, and replace the `return` line**

```js
  const FILTER_KEYS = ['content', 'style', 'category', 'tree'];

  function identify(b) {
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
          tree: info.tree,
        });
        const parts = [row.role, row.en, row.tree, row.compName, row.notes]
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
      if (exact) return r.en === exact.en || Aliases.normalize(r.tree) === q;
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

  return {
    validate: validate,
    flatten: flatten,
    search: search,
    facets: facets,
    CATEGORIES: CATEGORIES,
    ITEM_FIELDS: ITEM_FIELDS,
    FILTER_KEYS: FILTER_KEYS,
  };
```

Note on `search(rows, 'mace')`: `lookup('mace')` hits the English name of `MAZA 1H` (tree Mace), so the tree clause returns every Mace-tree row. `lookup('oathkeepers')` only matches the Oathkeepers row because no tree is called "oathkeepers".

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: all tests PASS (7 aliases + 13 builds).

- [ ] **Step 5: Commit**

```bash
git add src/builds.js test/builds.test.js
git commit -m "feat: search builds by alias, tree, item and filters"
```

---

### Task 4: Real data file and its test

**Files:**
- Create: `data/builds.json`
- Test: `test/data.test.js`

- [ ] **Step 1: Write the failing test**

`test/data.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Builds = require('../src/builds');

const file = path.join(__dirname, '..', 'data', 'builds.json');

test('data/builds.json is valid JSON and passes validation', () => {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(Builds.validate(data), []);
});

test('every build in data/builds.json resolves to a known tree', () => {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const unknown = Builds.flatten(data)
    .filter((r) => r.tree === '?')
    .map((r) => r.compId + ': ' + r.role);
  // PASILLO / ARBOL are allowed to stay unknown until the user explains them.
  const allowed = unknown.filter((s) => !/pasillo|arbol/i.test(s));
  assert.deepEqual(allowed, [], 'add these roles to src/aliases.js');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `ENOENT: no such file or directory ... data/builds.json`

- [ ] **Step 3: Create the empty data file**

`data/builds.json`:

```json
{
  "version": 1,
  "updated": "2026-12-15",
  "comps": []
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: all tests PASS (7 + 13 + 2).

- [ ] **Step 5: Commit**

```bash
git add data/builds.json test/data.test.js
git commit -m "feat: add build data file with validation test"
```

---

### Task 5: The page (`index.html`, `style.css`, `src/app.js`)

**Files:**
- Create: `index.html`
- Create: `style.css`
- Create: `src/app.js`

- [ ] **Step 1: Write `index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Guild Builds</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="top">
    <h1>Guild Builds</h1>
    <span id="updated"></span>
  </header>
  <section class="controls">
    <input id="q" type="search" placeholder="Search: juradores, oathkeepers, judicator, mace…" autofocus>
    <select id="f-content"><option value="">All content</option></select>
    <select id="f-style"><option value="">All comps</option></select>
    <select id="f-category"><option value="">All roles</option></select>
    <select id="f-tree"><option value="">All trees</option></select>
  </section>
  <p id="status">Loading…</p>
  <main id="results"></main>
  <script src="src/aliases.js"></script>
  <script src="src/builds.js"></script>
  <script src="src/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write `style.css`** (role colours follow the guild sheet legend)

```css
:root {
  --bg: #14161a; --panel: #1e2127; --text: #e6e6e6; --muted: #9aa0a6; --line: #2c3038;
  --caller: #22c7d6; --tank: #3b82f6; --support: #eab308; --debuff: #f97316;
  --dps: #ef4444; --healer: #22c55e; --mount: #d946ef;
}
* { box-sizing: border-box; }
body { margin: 0; font: 15px/1.4 system-ui, sans-serif; background: var(--bg); color: var(--text); }
.top { display: flex; align-items: baseline; gap: 1rem; padding: 1rem 1.25rem 0; }
h1 { margin: 0; font-size: 1.4rem; }
#updated, #status { color: var(--muted); font-size: .85rem; }
.controls { display: flex; flex-wrap: wrap; gap: .5rem; padding: 1rem 1.25rem; }
.controls input { flex: 1 1 260px; }
input, select {
  background: var(--panel); color: var(--text); border: 1px solid var(--line);
  border-radius: 6px; padding: .5rem .6rem; font: inherit;
}
#status { padding: 0 1.25rem; margin: 0; }
#results {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: .75rem; padding: 1rem 1.25rem 2rem;
}
.card {
  background: var(--panel); border: 1px solid var(--line); border-left: 4px solid var(--muted);
  border-radius: 8px; padding: .75rem .9rem;
}
.card-head { display: flex; flex-wrap: wrap; gap: .5rem; align-items: baseline; }
.card h2 { margin: 0; font-size: 1.05rem; }
.en { color: var(--muted); }
.badge { margin-left: auto; font-size: .75rem; border: 1px solid var(--line); border-radius: 999px; padding: .1rem .5rem; }
.meta { color: var(--muted); font-size: .8rem; margin: .25rem 0 .5rem; }
dl { display: grid; grid-template-columns: auto 1fr; gap: .15rem .75rem; margin: 0; font-size: .9rem; }
dt { color: var(--muted); }
dd { margin: 0; }
.verify {
  margin-left: .4rem; font-size: .7rem; color: var(--debuff);
  border: 1px solid currentColor; border-radius: 4px; padding: 0 .3rem;
}
.swaps, .notes { font-size: .85rem; color: var(--muted); margin: .5rem 0 0; }
.cat-caller { border-left-color: var(--caller); }
.cat-tank { border-left-color: var(--tank); }
.cat-support { border-left-color: var(--support); }
.cat-debuff { border-left-color: var(--debuff); }
.cat-dps { border-left-color: var(--dps); }
.cat-healer { border-left-color: var(--healer); }
.cat-mount { border-left-color: var(--mount); }
```

- [ ] **Step 3: Write `src/app.js`** (DOM only; all text set with `textContent`)

```js
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const FILTERS = Builds.FILTER_KEYS;
  const LABELS = {
    weapon: 'Weapon', offhand: 'Off-hand', head: 'Head', chest: 'Chest', shoes: 'Shoes',
    cape: 'Cape', food: 'Food', potion: 'Potion', mount: 'Mount',
  };
  let rows = [];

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
  }

  function writeState() {
    const p = new URLSearchParams();
    if ($('#q').value) p.set('q', $('#q').value);
    FILTERS.forEach((k) => { const v = $('#f-' + k).value; if (v) p.set(k, v); });
    history.replaceState(null, '', '#' + p.toString());
  }

  function fillSelect(id, values) {
    const s = $(id);
    values.forEach((v) => { const o = el('option', null, v); o.value = v; s.appendChild(o); });
  }

  function card(r) {
    const c = el('article', 'card cat-' + r.category);
    const h = el('div', 'card-head');
    h.appendChild(el('h2', null, r.role));
    h.appendChild(el('span', 'en', r.en));
    h.appendChild(el('span', 'badge', r.tree));
    c.appendChild(h);
    const party = r.party && r.party.length ? ' · Party ' + r.party.join('/') : '';
    c.appendChild(el('p', 'meta', r.compName + party));
    const dl = el('dl');
    Object.keys(LABELS).forEach((k) => {
      if (!r[k]) return;
      dl.appendChild(el('dt', null, LABELS[k]));
      const dd = el('dd', null, r[k]);
      if ((r.verify || []).includes(k)) dd.appendChild(el('span', 'verify', 'verify'));
      dl.appendChild(dd);
    });
    c.appendChild(dl);
    if (r.swaps && r.swaps.length) c.appendChild(el('p', 'swaps', 'Swaps: ' + r.swaps.join(', ')));
    if (r.notes) c.appendChild(el('p', 'notes', r.notes));
    return c;
  }

  function render() {
    writeState();
    const filters = {};
    FILTERS.forEach((k) => { filters[k] = $('#f-' + k).value; });
    const found = Builds.search(rows, $('#q').value, filters);
    $('#status').textContent = rows.length
      ? found.length + ' of ' + rows.length + ' builds'
      : 'No builds loaded yet.';
    $('#results').replaceChildren(...found.map(card));
  }

  async function init() {
    try {
      const res = await fetch('data/builds.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const errors = Builds.validate(data);
      if (errors.length) throw new Error(errors.join('; '));
      rows = Builds.flatten(data);
      if (data.updated) $('#updated').textContent = 'Updated ' + data.updated;
    } catch (e) {
      $('#status').textContent = 'Could not load builds: ' + e.message;
      return;
    }
    const f = Builds.facets(rows);
    FILTERS.forEach((k) => fillSelect('#f-' + k, f[k]));
    readState();
    $('#q').addEventListener('input', render);
    FILTERS.forEach((k) => $('#f-' + k).addEventListener('change', render));
    window.addEventListener('hashchange', () => { readState(); render(); });
    render();
  }

  init();
})();
```

- [ ] **Step 4: Preview with the sample data**

`fetch` does not work from `file://`, so serve the folder. Temporarily point the page at the fixture to see real cards:

```bash
cd /home/xescugc/repos/albion-guild-builds
cp test/fixtures/sample.json data/builds.json
npm run serve
```

Open http://localhost:8000 and check:
- 5 cards show; status reads `5 of 5 builds`.
- Typing `maracas` leaves only the JURADORES card; the URL becomes `#q=maracas`.
- Reloading that URL keeps the search.
- Filter `content = static` leaves 2 cards; JURADORES card shows a `verify` tag next to the cape.
- Card left borders: tank blue, support yellow, dps red.

Then restore the empty data file and stop the server (Ctrl+C):

```bash
git checkout data/builds.json
git status --short   # data/builds.json must NOT appear as modified
```

- [ ] **Step 5: Run tests and commit**

Run: `npm test` — Expected: all PASS.

```bash
git add index.html style.css src/app.js
git commit -m "feat: builds search page"
```

---

### Task 6: Transcribe the guild's build images (repeat per image)

This task depends on the images the user will send. Do it once per image or sheet tab.

**Files:**
- Modify: `data/builds.json`
- Modify (only if a role does not resolve): `src/aliases.js` `TABLE`, plus one assertion for it in `test/aliases.test.js`

- [ ] **Step 1: Add one comp object per image** to `comps` in `data/builds.json`:
  - `id`: kebab-case, unique (e.g. `zvz-kite-s35`); `name`: the title exactly as on the image.
  - `content` / `style`: from the title (see the Data format section).
  - One `builds` entry per row: `role` exactly as written; `category` from the row colour; items in English in-game names; `party` if the sheet splits parties.
  - Any item identified only by its icon goes in `verify`.
  - Set `updated` to today's date.

- [ ] **Step 2: Run `npm test`**

Expected: PASS. If `every build ... resolves to a known tree` fails, it prints the roles; add each to `TABLE` in `src/aliases.js` with an assertion in `test/aliases.test.js`, then re-run until PASS.

- [ ] **Step 3: Preview** with `npm run serve`, search two roles from the image by their Spanish name, and compare the cards with the image.

- [ ] **Step 4: List every `verify` item for the user** to confirm in game.

- [ ] **Step 5: Commit**

```bash
git add data/builds.json src/aliases.js test/aliases.test.js
git commit -m "data: add <comp name> builds"
```

---

### Task 7: Publish on GitHub Pages

**Ask the user before running this task**: it creates a public GitHub repo under their account.

- [ ] **Step 1: Create the repo and push**

```bash
cd /home/xescugc/repos/albion-guild-builds
gh repo create albion-guild-builds --public --source . --push
```

Expected: `✓ Created repository xescugc/albion-guild-builds on GitHub` and the push succeeds.

- [ ] **Step 2: Enable Pages from `main` / root**

```bash
gh api repos/xescugc/albion-guild-builds/pages -X POST -f "source[branch]=main" -f "source[path]=/"
```

Expected: JSON with `"html_url": "https://xescugc.github.io/albion-guild-builds/"`.

- [ ] **Step 3: Verify the live site**

```bash
sleep 60; curl -s -o /dev/null -w '%{http_code}\n' https://xescugc.github.io/albion-guild-builds/data/builds.json
```

Expected: `200`. Open the URL, search `juradores`, and confirm the card appears.

---

## Next: Plan 2 — roster analyzer (not in this plan)

Written once this ships and the Discord exports are collected. Adds `src/parser.js` (Discord export → posts → slots), in-browser paste/drop storage (exports never committed), and views: least-filled roles, by tree, PVE demand per content, and "my fit" against the spec levels from the handoff. Reuses `src/aliases.js`.
