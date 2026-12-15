# Guided browser — design

## Why
The in-game Armory finds one build at a time. Guild members need the other questions answered:
"I'm going to CTA — which comps and builds do they need, and what do I wear?" and
"I have bows — which activities can I do with them, and in which comps?"

## Goals
- Two entry points on the home screen: **Tengo…** (weapon tree) and **Voy a…** (activity).
- Tree → every activity that uses that tree, listing its weapons → a weapon's build(s), shown inside their comp.
- Activity → its comps → a comp's roles grouped by role type → a role's full build.
- The full build shows every slot with the game's item icon and name, the abilities when the sheet has them, swaps and notes.
- Every screen has its own link (URL hash) so it can be pasted in Discord.
- Works well on a phone (members browse from Discord mobile).
- Search and the Matriz tab stay.

## Non-goals (for now)
- Copy-paste CTA sign-up templates (waits for the chat text).
- Ability icons (sheets only give which slot option; shown as text like "Q1 W3 P2").
- Password/encryption (separate decision before publishing).
- Re-reading the images for abilities (separate data task).

## Anti-goals
- A build step or dependencies.
- Showing anything from the Discord exports (member names).

## Approaches considered
- **A. Guided browser in the page (picked by the user).** New hash-routed screens over the same data.
- B. Icon filter chips on the current grid, grouped by comp — cheaper, but users still have to know what to filter.
- C. One generated HTML page per comp — breaks "no build step", data edits need regeneration.

## Screens (sketch)
```
Home                      Tengo: Arco (Bow)                 Voy a: Gank
[Tengo…]  icons per tree  ZvZ        Lamentaciones, Badon   ┌ BUILDS GANK - DPS (17) ┐
[Voy a…]  activity list   Gank       Arco susurrante …      ├ BUILDS GANK - CC  (4)  ┤
[search] [Matriz]         Rastreos   …  (click → build)     └ GANK ZONA ROJA   (10)  ┘

Comp: BUILDS GANK - DPS             Build: PATAS DE OSO (Gank · GANK - DPS)
Tanque  [icon] Hand of Justice      [icon] Arma    T8 Bear Paws · Patas de oso
DPS     [icon] Bear Paws  [icon] …  [icon] Casco   T7 Fiend Cowl  …
Healer  [icon] …                    Habilidades: Arma Q1 W3 P2 · …
                                    Cambios: …   ← back to comp
```

## Decisions (my calls, correct me)
- **Item icons** come from the official render service (`render.albiononline.com/v1/item/<ID>.png`).
  A generated name → item-ID table (same generator as `src/weapons.js`, all slots: armour, capes,
  food, potions, mounts, off-hands) maps the sheet names to IDs; tier and enchant come from the
  `T8.1` prefix. Items with no match show the name without an icon.
- **Tree icons**: the T8 icon of each tree's base weapon (e.g. Bow → `T8_2H_BOW`).
- **Routes**: `#/` home, `#/tree/Bow`, `#/activity/gank`, `#/comp/gank-dps`, `#/comp/gank-dps/3` (build),
  `#/search?q=…`, `#/matrix`. Old `#q=…` links keep working (go to search).
- **Logic in `src/builds.js`** (tested): `byTree(rows, tree)` → activities with their weapons and rows;
  `byActivity(rows, content)` → comps with build counts; `compRoles(rows, compId)` → roles grouped by category.
  `src/app.js` stays DOM-only with `textContent`.
- Spanish UI; English item names with the Spanish weapon name next to them, as today.

## Left to the builder
Exact styling, ordering inside lists (role type order: caller, tank, support, debuff, dps, healer, mount, scout, looter).
