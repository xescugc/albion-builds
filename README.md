# Albion Builds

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
