#!/usr/bin/env node
// Daily price snapshot (current listings + sales history): asks the Albion Online Data Project (EU) for every item version the
// builds can use and writes data/prices.json. Run by .github/workflows/prices.yml.
// Usage: node tools/fetch-prices.js [builds.json] [out.json]
'use strict';
const fs = require('fs');
const path = require('path');
const Prices = require('../src/prices');

const ROOT = path.join(__dirname, '..');
const BUILDS = process.argv[2] || path.join(ROOT, 'data/builds.json');
const OUT = process.argv[3] || path.join(ROOT, 'data/prices.json');
const API = 'https://europe.albion-online-data.com/api/v2/stats/';
const MAX_IDS_LEN = 3500;
const MAX_AGE_DAYS = 7; // current listings older than this are dropped
const SOLD_WINDOW_DAYS = 180; // sales history looked at: as far back as the API keeps (~5-6 months)
const SOLD_WEEK_DAYS = 7; // averaged over the latest week of sales
const PAUSE_MS = 1000; // the API allows 100 requests a minute; stay far below

const day = (offset) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(kind, ids) {
  const url = API + kind + '/' + ids.join(',') + '.json?locations=' + encodeURIComponent(Prices.CITIES.join(',')) +
    (kind === 'history' ? '&time-scale=24&date=' + day(-SOLD_WINDOW_DAYS) + '&end_date=' + day(1) : '&qualities=1,2,3,4,5');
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
  const sold = [];
  for (let i = 0; i < groups.length; i++) {
    if (i) await sleep(PAUSE_MS);
    (await get('prices', groups[i])).forEach((r) => rows.push(r));
    await sleep(PAUSE_MS);
    (await get('history', groups[i])).forEach((r) => sold.push(r));
  }
  const now = new Date();
  // Sorted keys keep the daily diff small and readable.
  const sorted = (o) => { const out = {}; Object.keys(o).sort().forEach((k) => { out[k] = o[k]; }); return out; };
  const items = sorted(Prices.reduce(rows, now, MAX_AGE_DAYS));
  const hist = sorted(Prices.history(sold, now, SOLD_WINDOW_DAYS, SOLD_WEEK_DAYS));
  // items: cheapest current listing [q1..q5]; sold: average sale price of the latest week of sales
  // [q1..q5] and days since that latest sale [q1..q5].
  fs.writeFileSync(OUT, JSON.stringify({ updated: now.toISOString(), items: items, sold: hist }) + '\n');
  console.log(ids.size + ' ids in ' + groups.length * 2 + ' requests; ' + Object.keys(items).length + ' listed, ' +
    Object.keys(hist).length + ' with recent sales');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
