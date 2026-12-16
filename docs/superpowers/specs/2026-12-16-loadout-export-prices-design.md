# Loadout export and prices — design

## Why

Members open a build and still have to rebuild it by hand in game and guess what it costs.
The game's Loadouts window (L) accepts a loadout pasted as JSON, and a public price API exists,
so the site can hand them a ready loadout at the cheapest equivalent tier and show what it costs.

## Decided with the user (2026-12-16)

- **Daily prices.** A scheduled GitHub Action fetches EU prices once a day for every item version
  the builds can use and pushes `data/prices.json`. Every visitor gets those at once; nobody's
  browser hits the API on comp pages.
- **Live refresh on a build page.** Opening a build fetches fresh prices for that build only
  (one request); its price tags show "cargando…" until it answers. On failure the daily prices stay.
- **City selector**, Martlock by default. **Quality selector**, "Excelente o mejor" by default
  (cheapest listing at that quality or above).
- **Default version of each item: the cheapest equivalent.** Equivalent = same tier + enchant sum
  (T9 = 8.1 = 7.2 = 6.3 = 5.4). ZvZ uses the sheet's minimum tier; every other build uses T8
  equivalent (8.0 / 7.1 / 6.2 / 5.3 / 4.4). Food, potions and mounts stay as the sheet says.
  Each item can be changed by hand on the build page.
- **Comp page:** a price tag on every build, from the daily prices.
- **"Copiar para el juego":** one build at a time (no export-all), abilities included where known.
- **Inventory extras** (checkboxes anyone can change): siphoned-energy bottles for overcharge
  (`UNIQUE_GVGTOKEN_GENERIC`, 2) and Swiftclaw (`T5_MOUNT_COUGAR_KEEPER`) on by default for ZvZ;
  T6 siege hammer (`T6_2H_TOOL_SIEGEHAMMER`) on by default for tanks; all off otherwise.
- **Contact** stays a Discord ping; no suggestion box (no server to store it).

## Approaches considered

1. Live API calls from every page — rejected: a ZvZ comp needs ~10 requests per visit, the API
   is community-run (100/min, 300/5 min per IP), and pages would be slow or empty when it is down.
2. **Daily snapshot + one live request per opened build — chosen** (user's proposal).
3. Price button the user clicks — rejected by the user: prices should just be there.

## Facts the build relies on

- Loadout JSON (from AlbionZVZ's export code): `{"version":1,"name":"…","equipment":[{"item":
  "T8_2H_GLAIVE@1","quality":1,"activeSpells":[…],"passiveSpells":[…]},{"item":"T8_POTION_HEAL@1",
  "stack":5}],"inventory":[…]}`. Not yet tested by pasting in game: the user checks the first one.
- Price API: `https://europe.albion-online-data.com/api/v2/stats/prices/<ids>.json?locations=…
  &qualities=1,2,3,4,5`, CORS open, compression required, 100 req/min and 300 per 5 min per IP.
  Prices are crowd-sourced and patchy: "sin precio" is a normal state.

## Left to the builder

File layout, the prices.json shape, how stale a price may be before it is dropped, URL chunking.
