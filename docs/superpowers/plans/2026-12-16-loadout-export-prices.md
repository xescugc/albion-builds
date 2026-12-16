# Loadout export and prices Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Daily EU prices for every item version the builds can use, then price tags, cheapest-tier choice and a "copy to game" loadout export.

**Architecture:** Pure logic in a new UMD module `src/prices.js` (tested with `node --test`); a Node script `tools/fetch-prices.js` that uses it and writes `data/prices.json`; a scheduled GitHub Action that runs the script and pushes. UI work (Tasks 3–5) goes in `src/app.js`.

**Tech Stack:** vanilla JS (UMD, no deps), Node 22 built-in `fetch`, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-16-loadout-export-prices-design.md`

## Global Constraints

- No dependencies, no build step. Logic in `src/` UMD modules; `src/app.js` is DOM only, `textContent` only.
- API host `https://europe.albion-online-data.com`; always send `Accept-Encoding: gzip`.
- Cities: Martlock, Bridgewatch, Lymhurst, Fort Sterling, Thetford, Caerleon, Brecilien (no Black Market).
- Qualities 1–5 (Normal … Masterpiece).
- Equivalent level = tier + enchant; enchant 0–4; only tiers the item exists in (`Items` TIERS).
- ZvZ (`content === 'zvz'`) uses the sheet's level; every other build uses level 8. Food, potion, mount: as stored.
- Extras: `UNIQUE_GVGTOKEN_GENERIC`, `T5_MOUNT_COUGAR_KEEPER`, `T6_2H_TOOL_SIEGEHAMMER`.
- `npm test` before every push.

## Review Focus

- An item whose name `Items` doesn't know → skipped, not a crash (script and UI).
- A "T9" sheet item → variants 8.1/7.2/6.3/5.4, never a "T9_…" id.
- An API chunk failing (429/5xx) → the script fails without writing a half-empty prices.json.
- Prices older than 7 days → dropped, so stale listings don't look current.
- An item that only exists from T4 to T8 at level 8 → 4.4 included, nothing below T4.

---

### Task 1: Daily prices

**Files:**
- Modify: `tools/gen-items.py` and `src/items.js` (add `ref`)
- Create: `src/prices.js`, `test/prices.test.js`, `tools/fetch-prices.js`, `.github/workflows/prices.yml`
- Modify: `test/items.test.js`

**Interfaces:**
- Produces: `Items.ref(name) -> {suffix: string, tiers: number[]} | null` (suffix without tier or `@`).
- Produces: `Prices.level(name, sheetTier: boolean) -> number | null` (tier+enchant, or 8; null if no tier and sheetTier).
- Produces: `Prices.variants(name, level) -> string[]` (ids, highest tier first).
- Produces: `Prices.buildIds(row) -> string[]` (default-level ids for gear slots + as-stored consumables/mount).
- Produces: `Prices.EXTRAS`, `Prices.CITIES`.
- Produces: `Prices.chunk(ids, maxLen) -> string[][]`.
- Produces: `Prices.reduce(rows, now: Date, maxAgeDays) -> {[id]: {[city]: number[5]}}` (0 = no price).
- Produces: `data/prices.json = {updated: ISO string, items: <reduce output>}`.

- [ ] Write failing tests for `Items.ref`, `level`, `variants`, `buildIds`, `chunk`, `reduce` (cases above + Review Focus).
- [ ] Run `npm test`: they fail.
- [ ] Implement; `npm test` passes.
- [ ] Write `tools/fetch-prices.js` (collect ids from all builds + EXTRAS, chunk ≤ 3500 chars, fetch sequentially, abort on any non-200, write prices.json) and run it once locally.
- [ ] Workflow: cron daily + `workflow_dispatch`, `permissions: contents: write`, commit only when prices.json changed.
- [ ] Commit, push, trigger the workflow once, check it commits and Pages rebuilds.

### Task 2: Cheapest choice — `Prices.cheapest(table, ids, city, minQuality) -> {id, price} | null`, `Prices.buildCost(row, table, city, minQuality)`.

### Task 3: Comp page price tags + city/quality selectors (Martlock, Excelente default, kept in localStorage).

### Task 4: Build page: per-item version + price, total, live refresh with "cargando…", manual override.

### Task 5: "Copiar para el juego": `Prices.loadout(row, choice, extras) -> object` per the spec's JSON; extras defaults (ZvZ bottles+Swiftclaw, tanks hammer).
