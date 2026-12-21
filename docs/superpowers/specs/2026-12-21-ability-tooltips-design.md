# In-game style tooltips for abilities, food and potions

## Intent

Hovering (desktop) or tapping (phone) an ability, food or potion icon on a build shows a panel like
the game's own tooltip: name, stat lines (energy, cast time, range, cooldown) and the game's
description in Spanish, with the numbers the game would show for the build's items. Today the
icon only shows a one-line name in the caption under the grid.

## Goals / non-goals

- Goal: the game's own text (localization dump), in Spanish, with its colour tags
  (`[dmg]`, `[heal]`, `[cc]`, `[buff]`, `[other]`) rendered as colours.
- Goal: numbers as in game for the item alone: damage, healing and shields scaled by item power;
  they follow the price bar's tier/quality menus.
- Non-goal: the player's own spec (mastery IP). Values are for the item with no spec, and the panel
  says so ("a 1275 de poder, sin maestría").
- Anti-goal: a wrong number shown as if exact. A placeholder the data can't fill is left out of the
  sentence's number (shown as "—"), never guessed.

## Approaches

1. **Chosen: generated text file + scaling in the browser.** `tools/gen-spells.py` (already reads
   the dumps) also writes `data/spell-text.json`: for each ability the builds use (abilities,
   suggest, weapon E) and each food/potion, the ES (and EN) name and description with fixed numbers
   already filled in, and scaling numbers stored as `{base, kind}`. The browser fetches it once on
   the first tooltip and computes the scaled numbers from the build's item.
2. Load the dumps in the browser: ~100 MB. Rejected.
3. Pre-render text at one fixed item power: ignores the tier/quality menus. Rejected.

## Formula (checked against the player's in-game screenshots, 2026-12-21)

Let `f = progression^(IP/100)`, progression from `gamedata.json` ItemPowerProgression by slot
(`mainhand_1h` 1.0825; `mainhand_2h`, head, armor, shoes, offhand 1.0918 for ability power;
energy 1.0918 everywhere). IP = the item's `@itempower` for the tier/enchant shown (cheapest
equivalent version) + quality bonus (`@itempowerbonus` 0/20/40/60/100). No spec.

- Energy: `round(energyusage × f_energy)` — exact (Blessed Aurora 20 → 103, Guard Rune 14 → 72,
  both IP ≈ 1866). Relative energy (`@energyusageisrelative`) shows as a percent, unscaled.
- Healing (`directattributechange` health, positive): `change × f^0.6634` — exact (50 → 148).
- Damage (`directattributechange` health, negative): `|change| × f` (emulator's ability power,
  same basis as healing). Not yet checked in game.
- Shields (`damageshield.damageabsorbed`): `≈ value × f`, shown with "≈" (in game was 6% higher).
- Buff amounts that scale (resistances, `physicalarmor`/`magicresistance`): "—" until explained
  (0.06 showed as 21).
- Unscaled, exact: durations, radius, targets, percentages of move speed/slow, cast time, range,
  cooldown (base; the player's own cooldown reduction is not applied).
- Food and potions: the spell of the item's enchant (`enchantments[].@consumespell`, e.g. T7.1
  omelette = `_P6`), values unscaled — exact. Defence bonus shows as `v / (1 + v)` (0.074 → 6.89%).
  Percent buffs ×100.
- Item-dependent numbers only: the panel's header says "a <IP> de poder, sin maestría".

## Placeholders

- `$path$` = a field of the ability itself (`spelleffectarea[0].time`, `…outerradius_max` = upper end
  of `"2-11"`, `…width_max` = last value of `"AS 0:0; 0.4:18"`); `$$OTHER_SPELL.path$` = a field of
  another spell; `{0}`… = the spell's `locareferences.description.locareference[n].@tag`, resolved
  the same way. An unresolvable path → "—".
- `@SPELLS_STANDARD_STATBLOCK` gives the stat lines.
- Fields that are a `change` of `health` are the scaled ones; the generator tags them.

## UI

- A panel (`.tip`) positioned by the icon on hover/focus; on touch, tap opens it and tap outside
  closes. Replaces the caption line for these icons; gear icons keep the caption.
- Dark game-like panel: icon + name, stat lines, coloured description. `textContent` only.
- Mobile: full width at the bottom of the screen.

## Left to the builder

File layout of `data/spell-text.json`, the parser for `$…$` paths, tests for the formula (Electric
Discharge 49 at IP 1000) and the placeholder resolver.
