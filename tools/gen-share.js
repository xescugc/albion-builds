#!/usr/bin/env node
// Writes, from data/builds.json and index.html (see src/share.js):
//  - one copy of index.html per screen at its clean address (comp/<id>/<n>/index.html, tree/…,
//    activity/…, matrix/, search/), each with that screen's link-preview tags;
//  - index.html's own (home) preview tags and 404.html (any other address: the app shows it);
//  - the old preview pages s/<name>.html, which now send visitors to the clean address.
// Run after changing builds.json or index.html, then node tools/gen-cards.js for the pictures.
// test/share.test.js fails while any of these are out of date.
'use strict';
const fs = require('fs');
const path = require('path');
const Share = require('../src/share');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://xescugc.github.io/albion-builds/';
// Top folders that hold only generated pages: emptied and rewritten on every run.
const GENERATED = ['comp', 'activity', 'tree', 'matrix', 'search'];

const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/builds.json'), 'utf8'));
const indexFile = path.join(ROOT, 'index.html');
const template = fs.readFileSync(indexFile, 'utf8');

// Old preview pages.
const dir = path.join(ROOT, Share.DIR);
const pages = Share.pages(data);
const names = new Set(pages.map((p) => p.name));
if (names.size !== pages.length) throw new Error('two screens share a preview page name');
fs.mkdirSync(dir, { recursive: true });
fs.readdirSync(dir).forEach((f) => { if (f.endsWith('.html') && !names.has(f.slice(0, -5))) fs.unlinkSync(path.join(dir, f)); });
pages.forEach((p) => fs.writeFileSync(path.join(dir, p.name + '.html'), Share.html(p, SITE)));

// Clean addresses.
const site = Share.sitePages(data);
const [home] = site;
fs.writeFileSync(indexFile, Share.appHtml(template, home, SITE));
fs.writeFileSync(path.join(ROOT, '404.html'), Share.appHtml(template, home, SITE, true));
GENERATED.forEach((d) => fs.rmSync(path.join(ROOT, d), { recursive: true, force: true }));
const seen = new Set();
site.slice(1).forEach((p) => {
  const rel = decodeURIComponent(p.path.split('?')[0]);
  if (!GENERATED.includes(rel.split('/')[0])) throw new Error('unexpected address ' + p.path);
  if (seen.has(rel)) throw new Error('two screens share the address ' + rel);
  seen.add(rel);
  fs.mkdirSync(path.join(ROOT, rel), { recursive: true });
  fs.writeFileSync(path.join(ROOT, rel, 'index.html'), Share.appHtml(template, p, SITE));
});
console.log(site.length + ' pages at clean addresses, ' + pages.length + ' old preview pages in ' + Share.DIR);
