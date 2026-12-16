# Albion guild builds

Static GitHub Pages site (vanilla JS, no build step, no dependencies) for an Albion Online
Spanish-speaking guild (Europe server). Player: xescugc.

## Where things are

- **Plan to execute now:** `docs/superpowers/plans/2026-12-15-guild-builds-search.md` (builds search).
  The folder and `git init` already exist, so Task 0 Step 1 only needs the subfolders
  (`mkdir -p src data test/fixtures`).
- **Full context / Plan 2 input:** `docs/handoff.md` — Spanish→English→tree weapon table,
  Discord export format, player's spec levels, roster findings. Plan 2 (roster analyzer) is
  written only after Plan 1 ships.

## Rules

- **Public site.** GitHub Pages is public. Build sheets go in `data/builds.json`. Discord
  exports (member names) are NEVER committed — Plan 2 loads them in-browser only.
- After editing `data/builds.json` or `index.html` run `node tools/gen-share.js && node tools/gen-cards.js`: one copy of index.html per screen at its clean address (`comp/<id>/<n>/`, `activity/`, `tree/`, `matrix/`, `search/`, plus `404.html`) with its link-preview tags, and the preview pictures in `s/img/` (drawn with local headless Chrome). Edit index.html only outside its `<!-- share -->` block. `npm test` fails until you regenerate.
- Logic lives in UMD modules under `src/` and is tested with `npm test` (`node --test`).
  `src/app.js` is DOM only and sets text with `textContent`.
- Build data comes from images of the guild's build sheets the user sends. Items identified
  only by icon go in the build's `verify` list; list them for the user to check in game.
- `PASILLO` and `ARBOL` are unknown sheet terms → tree `?` until the user explains them.
- **Published:** public repo `xescugc/albion-builds`, GitHub Pages from `main` root →
  https://xescugc.github.io/albion-builds/ . Pushing to `main` updates the live site: run `npm test` first.
- `docs/handoff.md` is local only (gitignored): it has Discord member names and personal spec
  levels. Never commit it; grep new files for `@mentions` before pushing.
- Push uses HTTPS with the repo-local credential helper (`gh auth git-credential`).
