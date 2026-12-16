#!/usr/bin/env node
// Draws the link-preview pictures s/img/<name>.jpg (builds and comps, see src/share.js) with
// headless Chrome, only for cards that changed since the last run (s/img/cards.json).
// Chrome: CHROME=/path/to/chrome, else the Playwright headless shell in ~/.cache/ms-playwright.
// Needs internet (item icons come from render.albiononline.com). test/share.test.js fails while stale.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const Share = require('../src/share');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, Share.DIR, 'img');
const MANIFEST = path.join(DIR, 'cards.json');
const PARALLEL = 6;

function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = path.join(os.homedir(), '.cache/ms-playwright');
  const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell')).sort() : [];
  for (const d of dirs.reverse()) {
    const p = path.join(base, d, 'chrome-headless-shell-linux64/chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('no Chrome found: set CHROME=/path/to/chrome');
}

function draw(bin, p) {
  const out = path.join(DIR, p.name + '.jpg');
  const url = 'file://' + path.join(__dirname, 'card.html') + '#' + encodeURIComponent(JSON.stringify(p.card));
  return new Promise((resolve, reject) => execFile(bin, ['--no-sandbox', '--hide-scrollbars', '--screenshot=' + out,
    '--window-size=' + p.card.w + ',' + p.card.h, '--virtual-time-budget=8000', url],
  { timeout: 60000 }, (err) => (err && !fs.existsSync(out) ? reject(err) : resolve())));
}

async function main() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/builds.json'), 'utf8'));
  const pages = Share.pages(data).filter((p) => p.card).concat([{ name: 'home', card: Share.homeCard(data) }]);
  fs.mkdirSync(DIR, { recursive: true });
  const done = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
  const keep = new Set(pages.map((p) => p.name));
  fs.readdirSync(DIR).forEach((f) => { if (f.endsWith('.jpg') && !keep.has(f.slice(0, -4))) fs.unlinkSync(path.join(DIR, f)); });
  const todo = pages.filter((p) => done[p.name] !== Share.cardHash(p.card) || !fs.existsSync(path.join(DIR, p.name + '.jpg')));
  const bin = chrome();
  let next = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < todo.length) {
      const p = todo[next++];
      fs.rmSync(path.join(DIR, p.name + '.jpg'), { force: true });
      await draw(bin, p);
      done[p.name] = Share.cardHash(p.card);
    }
  }));
  const manifest = {};
  pages.forEach((p) => { manifest[p.name] = done[p.name]; });
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, Object.keys(manifest).sort(), 1) + '\n');
  console.log(todo.length + ' drawn, ' + (pages.length - todo.length) + ' unchanged');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
