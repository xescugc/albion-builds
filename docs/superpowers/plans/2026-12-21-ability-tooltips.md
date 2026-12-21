# In-game style tooltips Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hovering or tapping an ability, food or potion icon on a build shows a game-like tooltip
(name, stat lines, coloured Spanish description) with numbers for the build's item.

**Architecture:** `tools/gen-spells.py` also writes `data/spell-text.json` (templates + values +
item IP table), resolving every `$…$`/`{n}` placeholder at build time. A new UMD module
`src/tips.js` turns a template into display lines for a given item power. `src/app.js` shows one
shared panel, fetching the JSON on first use.

**Tech Stack:** Python 3 (generator, stdlib only), vanilla JS UMD modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-21-ability-tooltips-design.md`

## Global Constraints

- Static site, no dependencies, no build step; `src/app.js` is DOM only and sets text with `textContent`.
- Spanish first (game ES text; EN kept for the name line like today's captions: `es · en`).
- Numbers: Spanish decimal comma, at most 2 decimals, trailing zeros trimmed (10,5 · 6,89 · 2149).
- Item-scaled numbers are for the item alone: header line `a <IP> de poder, sin maestría`.
- Never guess: a value the data can't give renders as `—`; shields render with a leading `≈`.
- After changing `index.html` run `node tools/gen-share.js && node tools/gen-cards.js`.

## Review Focus

- Ability whose description has no `_DESC` entry or an unresolvable path → panel shows name + stats, the missing number as `—`, never `undefined`/`NaN`.
- Suggested (SUG) and unknown (`?`) ability cells → SUG shows the suggested spell's tooltip; `?` keeps today's caption only.
- Tier/quality menus changed while a tooltip is open → next open uses the new IP (no stale cache keyed only by spell).
- Touch: tap opens, tap elsewhere closes, page scroll is not blocked; keyboard focus opens it too.
- `data/spell-text.json` fails to load (offline) → hover still shows the name (today's behaviour).

---

### Task 1: Generate `data/spell-text.json`

**Files:**
- Modify: `tools/gen-spells.py`
- Create: `data/spell-text.json` (generated)
- Test: `test/spelltext.test.js`

**Interfaces:**
- Produces `data/spell-text.json`:
  ```
  { "version": 1,
    "consts": { "prog": {"mainhand_1h":1.0825,"mainhand_2h":1.0918,"offhand":1.0918,"head":1.0918,
                         "armor":1.0918,"shoes":1.0918}, "energy": 1.0918, "heal": 0.6634,
                "quality": [0,20,40,60,100] },
    "items": { "<id without T and @>": {"ip8": <IP of the T8 .0 item>, "slot": "<prog key>"} },
    "consumables": { "<item id with @n, e.g. T7_MEAL_OMELETTE_AVALON@1>": "<spell id>" },
    "spells": { "<id>": { "name": [es, en], "desc": [es, en],   // "{0}", "{1}"… mark values
                          "vals": [ {"v": number|null, "u": "s"|"m"|"%"|"", "k"?: "dmg"|"heal"|"shield"} ],
                          "stats": {"energy": number|null, "rel": bool, "cast": n, "range": n, "cd": n},
                          "kind": "ability"|"potion"|"food" } } }
  ```
  Values come from `consts` and the dumps' `gamedata.json` (copy the numbers from ItemPowerProgression).

- [ ] **Step 1: Write the failing test** (`test/spelltext.test.js`, reads the generated file)

```js
const T = require('../data/spell-text.json');
test('spell-text resolves placeholders and units', () => {
  const e = T.spells.ELECTRICSHOCK;
  assert.equal(e.name[0], 'Descarga eléctrica');
  assert.ok(!/\$/.test(e.desc[0]));                       // no raw $path$ left
  assert.ok(e.vals.some((x) => x.v === 11 && x.u === 'm')); // outerradius_max of "2-11"
  assert.ok(e.vals.some((x) => x.v === 20.18 && x.k === 'dmg'));
  assert.deepEqual(T.spells.ELECTRICSHOCK.stats, { energy: 0, rel: false, cast: 0, range: 0, cd: 45 });
});
test('locareferences fill {n} and consumables use the enchant spell', () => {
  assert.equal(T.consumables['T7_MEAL_OMELETTE_AVALON@1'], 'FOOD_BUFF_CASTSPEED_CDR_AVALON_P6');
  const om = T.spells.FOOD_BUFF_CASTSPEED_CDR_AVALON_P6;
  assert.deepEqual(om.vals.slice(0, 3).map((x) => [x.v, x.u]), [[10.5, '%'], [8.4, '%'], [6.89, '%']]);
  assert.equal(om.kind, 'food');
});
test('item IP table', () => {
  assert.deepEqual(T.items.HEAD_PLATE_KEEPER, { ip8: 1175, slot: 'head' });
  assert.equal(T.items['2H_SHAPESHIFTER_KEEPER'].slot, 'mainhand_2h');
});
```

- [ ] **Step 2: Run `node --test test/spelltext.test.js`** — Expected: FAIL (file missing).

- [ ] **Step 3: Implement in `tools/gen-spells.py`**: new args
  `… data/builds.json GAMEDATA_JSON OUT_TEXT_JSON` (usage docstring updated; gamedata from
  `https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/gamedata.json`).
  Spells covered: the existing `used` set + the consume spells of every food/potion in builds
  (`Items.id`-style id → `enchantments[].@consumespell`, base item's `@consumespell` for `.0`;
  parse the sheet name in Python the same way `src/items.js` does, or read ids by running
  `node -e` over `Items.id` — pick one and say which in the commit).
  Placeholder rules (spec §Placeholders):
  - path walk: `a[0].b` — a non-list node accepts `[0]`; `name_max`/`_min` on `"2-11"` → max/min;
    `"AS 0:0; 0.4:18"` → last number; `$$OTHER.path$` walks spell OTHER.
  - `{n}` → `locareferences.description.locareference[n].@tag`, resolved the same way.
  - units: key `time` → `s`; `radius|width|height|range|distance` in key → `m`;
    `buffovertime`/`buff` `value` → ×100 `%`, except `type` containing `defense` → `v/(1+v)×100 %`
    and `physicalarmor`/`magicresistance` → `v: null`;
    `directattributechange.change` on `health`: <0 → `k:"dmg"` (abs), >0 → `k:"heal"`; with
    `changetype` starting `relative` → ×100 `%`; `damageshield.damageabsorbed` → `k:"shield"`.
  - percent values rounded to 2 decimals (0.0689… → 6.89).
  - stats from the top spell: `@energyusage` (`rel` from `@energyusageisrelative`), `@castingtime`,
    `@castrange`, `@recastdelay`.
  - `kind`: `potion`/`food` from the consuming item's `@slottype`, else `ability`.
  - Unknown path → `{"v": null}` and a stderr warning listing spell + path.
  Write JSON with `ensure_ascii=False`, sorted keys, no indent.

- [ ] **Step 4: Regenerate and run tests**

Run (dumps in a scratch dir, as for `src/spells.js` today):
`python3 -I tools/gen-spells.py items.json spells.json localization.json data/builds.json gamedata.json data/spell-text.json > src/spells.js && npm test`
Expected: all pass; `git diff --stat src/spells.js` shows no change (or only newer dump names).

- [ ] **Step 5: Commit** `feat: generate data/spell-text.json (game tooltip text and values)`

### Task 2: `src/tips.js` — numbers and display lines

**Files:**
- Create: `src/tips.js` (UMD, global `Tips`, no deps)
- Test: `test/tips.test.js`

**Interfaces:**
- Consumes: the JSON shape of Task 1.
- Produces:
  - `Tips.itemPower(ip8: number, level: number, quality: 1..5, consts) -> number` = `ip8 + (level-8)*100 + consts.quality[quality-1]`
  - `Tips.num(v: number) -> string` (Spanish comma, ≤2 decimals, trimmed)
  - `Tips.time(s: number) -> string` (`'1,5s'`, `'3s'`, `'1m 57s'`, `'30m 00s'`, `'2m 00s'`)
  - `Tips.tags(text: string) -> [{text, cls}]` for `[dmg] [heal] [cc] [buff] [other]` (cls = tag name, null outside)
  - `Tips.render(data, spellId, ctx) -> {name, en, sub, stats: [[label, value]], lines: [[{text, cls}]]} | null`
    with `ctx = {item: '<id key of data.items>'|null, level, quality}`; `sub` = `'a 1275 de poder, sin maestría'`
    when the spell has a `k` value or scaled energy and `ctx.item` is known, else null.
    Scaling with `f = prog[slot]^(IP/100)`, `fe = energy^(IP/100)`: dmg `round(v×f)`, heal `round(v×f^heal)`,
    shield `'≈' + round(v×f)`, energy `round(e×fe)` (`rel` → `num(e×100)+'%'`); no item → base values for
    dmg/heal/shield/energy prefixed nothing and `sub` = `'valores base'`.
    Stat labels (ES): `Coste de energía`, `Lanzamiento`, `Alcance`, `Tiempo de espera`; potions show
    Alcance + Tiempo de espera, food only Tiempo de espera; `m` values as `num+'m'`, times via `time()`.
    Description split on `\n` into lines, `{n}` replaced by the formatted value (`—` for null) before `tags()`.

- [ ] **Step 1: Write the failing tests** (`test/tips.test.js`)

```js
const C = { prog: { mainhand_2h: 1.0918, head: 1.0918 }, energy: 1.0918, heal: 0.6634, quality: [0, 20, 40, 60, 100] };
test('itemPower', () => {
  assert.equal(Tips.itemPower(1175, 9, 1, C), 1275);
  assert.equal(Tips.itemPower(1175, 8, 5, C), 1275);
});
test('numbers and times', () => {
  assert.equal(Tips.num(10.5), '10,5'); assert.equal(Tips.num(6.89), '6,89'); assert.equal(Tips.num(2149), '2149');
  assert.equal(Tips.time(117), '1m 57s'); assert.equal(Tips.time(1800), '30m 00s');
  assert.equal(Tips.time(1.5), '1,5s'); assert.equal(Tips.time(3), '3s');
});
test('tags', () => {
  assert.deepEqual(Tips.tags('[dmg]49 de daño[/dmg] x'), [{ text: '49 de daño', cls: 'dmg' }, { text: ' x', cls: null }]);
});
test('scaling matches the in-game screenshots (IP 1866, 2H mace)', () => {
  const data = { consts: C, items: { M: { ip8: 1866, slot: 'mainhand_2h' } }, consumables: {},
    spells: { X: { name: ['X', 'X'], desc: ['{0} {1} {2}', ''], kind: 'ability',
      vals: [{ v: 50, u: '', k: 'heal' }, { v: 400, u: '', k: 'shield' }, { v: null, u: '' }],
      stats: { energy: 20, rel: false, cast: 0, range: 2, cd: 30 } } } };
  const r = Tips.render(data, 'X', { item: 'M', level: 8, quality: 1 });
  assert.equal(r.lines[0].map((p) => p.text).join(''), '148 ≈2060 —');
  assert.deepEqual(r.stats[0], ['Coste de energía', '103']);
  assert.deepEqual(r.stats[3], ['Tiempo de espera', '30s']);
  assert.equal(r.sub, 'a 1866 de poder, sin maestría');
});
test('damage: Electric Discharge 20.18 → 49 at IP 1000', () => {
  const data = { consts: C, items: { H: { ip8: 1000, slot: 'head' } }, consumables: {},
    spells: { E: { name: ['E', 'E'], desc: ['{0}', ''], kind: 'ability', vals: [{ v: 20.18, u: '', k: 'dmg' }],
      stats: { energy: 0, rel: false, cast: 0, range: 0, cd: 45 } } } };
  assert.equal(Tips.render(data, 'E', { item: 'H', level: 8, quality: 1 }).lines[0][0].text, '49');
});
test('unknown spell → null', () => assert.equal(Tips.render({ spells: {} }, 'NOPE', {}), null));
```

- [ ] **Step 2: Run `node --test test/tips.test.js`** — Expected: FAIL (module missing).
- [ ] **Step 3: Implement `src/tips.js`** to the Interfaces above.
- [ ] **Step 4: Run `npm test`** — Expected: all pass.
- [ ] **Step 5: Commit** `feat: Tips module (tooltip numbers and lines)`

### Task 3: Tooltip panel in the build view

**Files:**
- Modify: `src/app.js` (`cell()` ~296, ability lines ~382-410, consumables ~343), `style.css`, `index.html` (add `<script src="src/tips.js">` after `spells.js`)
- Regenerate: share pages + cards

**Interfaces:**
- Consumes: `Tips.render`, `Tips.itemPower` (via render ctx), `Prices.level(name, sheetTier, priceSettings.level)`,
  `priceSettings.quality`, `Items.id`.

- [ ] **Step 1:** `loadTips()` — fetch `data/spell-text.json` once (`cache: 'no-cache'`), keep the promise; on failure keep `null`.
- [ ] **Step 2:** `cell(cls, url, name, caption, tip)` — optional `tip: () => spec|null`. With a tip: on
  `mouseenter`/`focus` show the shared `#tip` panel next to the icon (flip above/left if it would leave the
  viewport); `mouseleave`/`blur` hides; `click` keeps today's caption and toggles the panel (touch).
  A document `pointerdown` outside the panel/icon hides it. Panel content built with `el()`/`textContent`:
  name (`es · en`), `sub` (muted), stat rows, description lines with `span.t-dmg|t-heal|t-cc|t-buff|t-other`.
  Until data has loaded, show only the name.
- [ ] **Step 3:** wire tips: confirmed and SUG ability cells → spell id, ctx from the slot's item
  (`item` = `Items.id(r[k])` without `T\d_` and `@\d`, `level` = `Prices.level(r[k], sheetTier, priceSettings.level)`,
  `quality` = `priceSettings.quality`); weapon E the same; food/potion cells →
  `data.consumables[Items.id(r[k])]` with `item: null`. `?` cells and gear cells: no tip.
- [ ] **Step 4:** CSS: `.tip` dark panel (`#14161b`, border `var(--line)`, radius 8px, max-width 340px,
  `position: fixed`, z-index above everything), title bold, stat rows two columns, colours: dmg `#e8743b`,
  heal `#5fd35f`, cc `#f2c94c`, buff `#4fc3f7`, other `#e6e6e6`. ≤480px: full width, pinned to the bottom (`left: 8px; right: 8px; bottom: 8px`).
- [ ] **Step 5:** add the script tag to `index.html`, run `node tools/gen-share.js && node tools/gen-cards.js && npm test` — Expected: pass.
- [ ] **Step 6: Verify.** Headless Chrome can't hover, so: (a) add to `test/tips.test.js` a test that
  renders from the real `data/spell-text.json`: `FOOD_BUFF_CASTSPEED_CDR_AVALON_P6` text contains `10,5%`,
  `8,4%`, `6,89%`, `30m 00s`; `POTION_MAXHP_P5` contains `2149%`, `119%`, and its stats end with
  `['Tiempo de espera', '2m 00s']`; `ELECTRICSHOCK` at `{item:'HEAD_PLATE_KEEPER', level: 8, quality: 1}`
  has `sub` `'a 1175 de poder, sin maestría'` and contains `11m` and `1,5s`. (b) Screenshot the build page at
  360px to check nothing moved. (c) Ask the user to hover a few icons on the local server (`npm run serve`).
- [ ] **Step 7: Commit** `feat: in-game style tooltips for abilities, food and potions`
