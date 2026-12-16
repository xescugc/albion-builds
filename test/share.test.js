const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Share = require('../src/share');

const SITE = 'https://xescugc.github.io/albion-builds/';

test('name gives each shareable route its preview page; home and search have none', () => {
  assert.equal(Share.name({ view: 'build', compId: 'zvz-kite-s35', index: 3 }), 'b-zvz-kite-s35-3');
  assert.equal(Share.name({ view: 'comp', compId: 'gank-dps' }), 'c-gank-dps');
  assert.equal(Share.name({ view: 'activity', content: 'group-dungeon' }), 'a-group-dungeon');
  assert.equal(Share.name({ view: 'tree', tree: 'War Gloves' }), 't-war-gloves');
  assert.equal(Share.name({ view: 'home' }), null);
  assert.equal(Share.name({ view: 'search', q: 'x', filters: {} }), null);
});

const data = {
  comps: [{
    id: 'gank-dps', name: 'BUILDS GANK - DPS', content: 'gank', style: 'kite',
    builds: [
      { role: 'CAMINALLAMAS', category: 'dps', weapon: 'T8 Flamewalker Staff', head: 'T7 Fiend Cowl', chest: 'T8 Assassin Jacket' },
      { role: 'PATAS <DE> OSO', category: 'tank', weapon: 'T8 Bear Paws' },
    ],
  }],
};

test('pages describe every activity, tree, comp and build in Spanish', () => {
  const pages = Share.pages(data);
  const by = Object.fromEntries(pages.map((p) => [p.name, p]));
  assert.deepEqual(Object.keys(by).sort(), ['a-gank', 'b-gank-dps-0', 'b-gank-dps-1', 'c-gank-dps', 't-axe', 't-fire']);
  const b = by['b-gank-dps-0'];
  assert.equal(b.hash, '#/comp/gank-dps/0');
  assert.equal(b.title, 'CAMINALLAMAS · DPS · Fuego');
  assert.match(b.description, /Bastón de Caminallamas/);
  assert.match(b.description, /Hábito de diablo/);
  assert.match(b.description, /BUILDS GANK - DPS/);
  assert.equal(b.image, 'https://render.albiononline.com/v1/item/T8_MAIN_FIRESTAFF_CRYSTAL.png?size=256');
  assert.equal(b.color, '#ef4444');
  assert.equal(by['c-gank-dps'].title, 'BUILDS GANK - DPS · Gank');
  assert.match(by['c-gank-dps'].description, /2 builds/);
  assert.equal(by['a-gank'].hash, '#/activity/gank');
  assert.equal(by['t-fire'].hash, '#/tree/Fire');
});

test('html has the preview tags, escapes text and sends the visitor to the page', () => {
  const p = Share.pages(data).find((x) => x.name === 'b-gank-dps-1');
  const h = Share.html(p, SITE);
  assert.match(h, /<meta property="og:title" content="PATAS &lt;DE&gt; OSO · Tanque · Hacha">/);
  assert.match(h, /<meta property="og:url" content="https:\/\/xescugc.github.io\/albion-builds\/s\/b-gank-dps-1.html">/);
  assert.match(h, /<meta property="og:image" content="https:\/\/render.albiononline.com\/v1\/item\/T8_2H_DUALAXE_KEEPER.png\?size=256">/);
  assert.match(h, /<meta name="theme-color" content="#3b82f6">/);
  assert.match(h, /location\.replace\('\.\.\/' \+ \(location\.hash \|\| '#\/comp\/gank-dps\/1'\)\)/);
  assert.ok(!/<DE>/.test(h));
});

test('the committed preview pages match data/builds.json (run: node tools/gen-share.js)', () => {
  const root = path.join(__dirname, '..');
  const real = JSON.parse(fs.readFileSync(path.join(root, 'data/builds.json'), 'utf8'));
  const want = Share.pages(real).map((p) => [p.name + '.html', Share.html(p, SITE)]);
  const dir = path.join(root, 's');
  const have = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  assert.deepEqual(have, want.map((w) => w[0]).sort());
  want.forEach(([f, h]) => assert.equal(fs.readFileSync(path.join(dir, f), 'utf8'), h, f));
});
