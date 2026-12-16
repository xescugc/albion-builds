#!/usr/bin/env node
// Daily price snapshot: asks the Albion Online Data Project (EU) for every item version the
// builds can use and writes data/prices.json. Run by .github/workflows/prices.yml.
// Usage: node tools/fetch-prices.js [builds.json] [out.json]
'use strict';
const fs = require('fs');
const path = require('path');
const Prices = require('../src/prices');

const ROOT = path.join(__dirname, '..');
const BUILDS = process.argv[2] || path.join(ROOT, 'data/builds.json');
const OUT = process.argv[3] || path.join(ROOT, 'data/prices.json');
const API = 'https://europe.albion-online-data.com/api/v2/stats/prices/';
const MAX_IDS_LEN = 3500;
const MAX_AGE_DAYS = 7;
const PAUSE_MS = 1000; // the API allows 100 requests a minute; stay far below

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(ids) {
  const url = API + ids.join(',') + '.json?locations=' + encodeURIComponent(Prices.CITIES.join(',')) + '&qualities=1,2,3,4,5';
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, { headers: { 'Accept-Encoding': 'gzip', 'User-Agent': 'albion-builds-prices' } });
    if (res.ok) return res.json();
    if (res.status === 429 && attempt === 0) {
      const reset = Number(res.headers.get('ratelimit-reset')) * 1000 - Date.now();
      await sleep(Math.min(Math.max(reset, 5000), 120000));
      continue;
    }
    throw new Error('price API ' + res.status + ' for ' + ids.length + ' ids');
  }
  throw new Error('price API still rate limited');
}

async function main() {
  const data = JSON.parse(fs.readFileSync(BUILDS, 'utf8'));
  const ids = new Set(Object.values(Prices.EXTRAS));
  data.comps.forEach((c) => c.builds.forEach((b) => {
    Prices.buildIds(Object.assign({}, b, { content: c.content })).forEach((id) => ids.add(id));
  }));
  const groups = Prices.chunk([...ids].sort(), MAX_IDS_LEN);
  const rows = [];
  for (let i = 0; i < groups.length; i++) {
    if (i) await sleep(PAUSE_MS);
    (await get(groups[i])).forEach((r) => rows.push(r));
  }
  const items = Prices.reduce(rows, new Date(), MAX_AGE_DAYS);
  // Sorted keys keep the daily diff small and readable.
  const sorted = {};
  Object.keys(items).sort().forEach((k) => { sorted[k] = items[k]; });
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), items: sorted }) + '\n');
  console.log(ids.size + ' ids in ' + groups.length + ' requests; ' + Object.keys(sorted).length + ' with a price');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
