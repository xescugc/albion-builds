# Guided Browser Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let guild members browse builds by "what I have" (weapon tree) or "what I'm going to do" (activity) down to a full build with item icons.

**Architecture:** Same static site. New pure, tested UMD modules (`src/items.js` generated, `src/router.js`) plus browse functions in `src/builds.js`; `src/app.js` renders hash-routed screens, DOM only.

**Tech Stack:** Vanilla JS (ES2020), `node --test`, Python 3 generator over the ao-data dumps, icons from `https://render.albiononline.com/v1/item/<ID>.png`.

**Spec:** `docs/superpowers/specs/2026-12-15-guided-browser-design.md`

## Global Constraints

- No build step, no dependencies; logic in UMD modules under `src/`, tested with `npm test`.
- `src/app.js` is DOM only and sets all text with `textContent` (never `innerHTML`).
- Spanish UI; items keep English names; weapons also show the Spanish name.
- Nothing from Discord exports (member names) in the repo.
- Every screen has its own URL hash; old `#q=…&tree=…` links keep working.
- Must be usable on a phone (≤ 400 px wide).

## Review Focus

- Item names with odd tier text (`T7 Avalonian Pork Omelette .1`, `T9 Armor of Valor`, no tier at all) → still get an icon or degrade to name only, never a broken image.
- Hash with unknown ids (`#/comp/nope`, `#/tree/Foo`, `#/comp/gank-dps/999`) → a "no encontrado" message with a link home, not a blank page or exception.
- Ids/tree names with spaces or accents in the hash (`War Gloves`) → encoded and decoded correctly.
- A comp whose builds have no `category` order match → roles still listed, in the fixed category order.
- Icon fails to load (offline/render down) → image hidden, name still shown.

---

### Task 1: Item icon table (`src/items.js`)

**Files:**
- Create: `tools/gen-items.py`, `src/items.js` (generated), `test/items.test.js`
- Modify: `test/data.test.js`

**Interfaces:**
- Produces: `Items.parse(name) -> {tier: number|null, enchant: number, base: string}`; `Items.id(name) -> string|null` (e.g. `'T8_2H_DUALAXE_KEEPER@1'`); `Items.icon(name, size=64) -> string|null` (render URL).

Generator: from `formatted/items.json`, keep ids whose part after `T<n>_` starts with one of `MAIN_ 2H_ OFF_ HEAD_ ARMOR_ SHOES_ CAPE MEAL_ POTION_ MOUNT_`, excluding `_BP`, `NONTRADABLE`, `TOOL`, `QUESTITEM`, `TUTORIAL`, `_VANITY`, `_SKIN`, `PROTOTYPE`, `TOKEN`. Name = EN-US with the tier adjective stripped (same regex as `gen-weapons.py`). Table: `name -> [idWithoutTierPrefix, [tiers…]]`; ids that only exist as `@1` (Command Mammoth) keep their `@1`. Lookup is case-insensitive.

- [ ] **Step 1: Write failing tests** in `test/items.test.js`:
  - `parse('T8.1 Bear Paws')` → `{tier: 8, enchant: 1, base: 'Bear Paws'}`; `parse('T7 Avalonian Pork Omelette .1')` → `{tier: 7, enchant: 1, base: 'Avalonian Pork Omelette'}`; `parse('Calming Potion')` → `{tier: null, enchant: 0, base: 'Calming Potion'}`.
  - `id('T8.1 Bear Paws')` = `'T8_2H_DUALAXE_KEEPER@1'`; `id('T7 Major Gigantify Potion')` = `'T7_POTION_REVIVE'`; `id('Lymhurst Cape')` uses the highest tier that exists (`'T8_CAPEITEM_FW_LYMHURST'`); `id('T9 Armor of Valor')` falls back to the highest existing tier; `id('(unidentified thing)')` = `null`.
  - `icon('T8 Bear Paws')` = `'https://render.albiononline.com/v1/item/T8_2H_DUALAXE_KEEPER.png?size=64'`.
  - In `test/data.test.js`: every item field and swap in `data/builds.json` has an `Items.id` (list the misses in the assertion message).
- [ ] **Step 2:** `npm test` → FAIL (`Cannot find module '../src/items'`).
- [ ] **Step 3:** Write `tools/gen-items.py` (usage line like `gen-weapons.py`), generate `src/items.js`; implement `parse/id/icon` in the generated tail.
- [ ] **Step 4:** `npm test` → PASS. If the data test lists misses, fix the generator when the game name exists, or the data when the sheet name is wrong (ledger each).
- [ ] **Step 5:** Commit `feat: item ids and icons from game data`.

### Task 2: Browse functions (`src/builds.js`)

**Interfaces:**
- Consumes: `flatten` rows (`compId, compName, content, category, tree, en, es, role`).
- Produces:
  - `Builds.CATEGORY_ORDER` = `['caller','tank','support','debuff','dps','healer','mount','scout','looter']`
  - `Builds.byTree(rows, tree) -> [{content, weapons: [{en, es, rows: [row]}]}]` — contents sorted by name, weapons by `en`.
  - `Builds.byActivity(rows, content) -> [{compId, compName, style, count}]` — in data order.
  - `Builds.compRoles(rows, compId) -> [{category, rows: [row]}]` — categories in `CATEGORY_ORDER`, rows in data order; each row keeps its index in the comp as `row.index`.
  - `flatten` adds `index` (position of the build inside its comp).

- [ ] **Step 1: Failing tests** in `test/builds.test.js` with the sample fixture: `byTree(rows,'Mace')` → `[{content:'static', weapons:[Incubus Mace]}, {content:'zvz', weapons:[Bedrock Mace, Oathkeepers]}]` (check `en` lists and that each weapon carries its rows); `byTree(rows,'Bow')` → `[]`; `byActivity(rows,'zvz')` → `[{compId:'zvz-kite-test', compName:'TEST ZVZ KITE', style:'kite', count:3}]`; `compRoles(rows,'zvz-kite-test')` categories `['tank','support']` with support rows `['JURADORES','GA']`; `rows[2].index === 2`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** run → PASS. **Step 5:** commit `feat: browse builds by tree, activity and comp`.

### Task 3: Router (`src/router.js`)

**Interfaces:**
- Produces: `Router.parse(hash) -> {view, ...params}` and `Router.format(route) -> hash`.
  Views: `home` `{}`; `tree` `{tree}`; `activity` `{content}`; `comp` `{compId}`; `build` `{compId, index}` (number); `search` `{q, filters:{content,compId,style,category,tree}}`; `matrix` `{}`.
  Hashes: `#/`, `#/tree/<tree>`, `#/activity/<content>`, `#/comp/<compId>`, `#/comp/<compId>/<index>`, `#/search?q=…&tree=…`, `#/matrix`. Path segments URI-encoded.

- [ ] **Step 1: Failing tests** `test/router.test.js`: round trip `format(parse(h)) === h` for each form incl. `#/tree/War%20Gloves`; `parse('')` and `parse('#')` → home; legacy `parse('#q=maracas&tree=Mace')` → `{view:'search', q:'maracas', filters:{tree:'Mace'}}`; legacy `#view=matrix` → matrix; `parse('#/comp/x/abc')` → `{view:'comp', compId:'x'}`; unknown `#/foo` → home.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** commit `feat: hash router`.

### Task 4: Screens (`index.html`, `style.css`, `src/app.js`)

**Interfaces:** consumes Tasks 1–3 and existing `search`, `facets`, `matrix`, `TREE_ES`.

Screens (Spanish copy):
- **Home**: title "¿Qué quieres hacer?"; section "Tengo…" = grid of tree tiles (icon `Items.icon('T8 ' + base weapon)`, Spanish tree name, number of activities); section "Voy a…" = activity tiles (label, number of comps and builds). Links to Buscar and Matriz in the header on every screen.
- **Tree** `Tengo: <tree>`: one block per activity: activity name (link to activity) + weapon chips (icon + EN · ES); a chip links to the first row's build; if a weapon has several rows, the chip shows the count and the block lists each `role · compName` as links.
- **Activity** `Voy a: <activity>`: comp cards (name, style, count) → comp.
- **Comp**: comp name, activity; for each category group a heading (Spanish label) and rows: weapon icon, role, EN · ES → build.
- **Build**: breadcrumb (activity › comp › role); slot list with 48 px icon + label + item name; abilities line; swaps (with small icons); notes; link back to comp.
- **Search** and **Matriz**: the existing views moved under these routes; matrix cell → `#/search?content=…&tree=…`.
- Not found: "No encontrado" + link "Volver al inicio".
- Base tree weapons for tiles: Arcane `Arcane Staff`, Axe `Battleaxe`, Bow `Bow`, Crossbow `Crossbow`, Cursed `Cursed Staff`, Dagger `Dagger`, Fire `Fire Staff`, Frost `Frost Staff`, Hammer `Hammer`, Holy `Holy Staff`, Mace `Mace`, Nature `Nature Staff`, Quarterstaff `Quarterstaff`, Shapeshifter `Prowling Staff`, Spear `Spear`, Sword `Broadsword`, War Gloves `Brawler Gloves`, Mount `Command Mammoth`.
- Images: `loading="lazy"`, `alt` = item name, `onerror` handler (set via `addEventListener('error')`) hides the image.

- [ ] **Step 1:** Add a test in `test/items.test.js` that every base tree weapon above has an `Items.id`. Run → FAIL only if a name is wrong; fix names.
- [ ] **Step 2:** Write the screens. `node --check src/app.js`.
- [ ] **Step 3:** `npm test` → PASS; export `git archive HEAD` to the preview dir and serve it over the tailnet (`:10001`); `curl` each asset → 200.
- [ ] **Step 4:** Commit `feat: guided browser screens`.
