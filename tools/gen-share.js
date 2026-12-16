#!/usr/bin/env node
// Writes the link-preview pages s/<name>.html from data/builds.json (see src/share.js).
// Run after changing builds.json; test/share.test.js fails while they are out of date.
'use strict';
const fs = require('fs');
const path = require('path');
const Share = require('../src/share');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://xescugc.github.io/albion-builds/';
const dir = path.join(ROOT, Share.DIR);
const pages = Share.pages(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/builds.json'), 'utf8')));
const names = new Set(pages.map((p) => p.name));
if (names.size !== pages.length) throw new Error('two screens share a preview page name');
fs.mkdirSync(dir, { recursive: true });
fs.readdirSync(dir).forEach((f) => { if (f.endsWith('.html') && !names.has(f.slice(0, -5))) fs.unlinkSync(path.join(dir, f)); });
pages.forEach((p) => fs.writeFileSync(path.join(dir, p.name + '.html'), Share.html(p, SITE)));
// The home preview lives in index.html itself: keep its picture tags in step with the home card.
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/builds.json'), 'utf8'));
const home = Share.homeCard(data);
const indexFile = path.join(ROOT, 'index.html');
const index = fs.readFileSync(indexFile, 'utf8')
  .replace(/<meta property="og:image"[^>]*>(\s*<meta property="og:image:(width|height)"[^>]*>)*/,
    '<meta property="og:image" content="' + SITE + Share.DIR + 'img/home.jpg?v=' + Share.cardHash(home) + '">\n' +
    '  <meta property="og:image:width" content="' + home.w + '">\n  <meta property="og:image:height" content="' + home.h + '">')
  .replace(/<meta name="twitter:card" content="[^"]*">/, '<meta name="twitter:card" content="summary_large_image">');
fs.writeFileSync(indexFile, index);
console.log(pages.length + ' preview pages in ' + Share.DIR);
