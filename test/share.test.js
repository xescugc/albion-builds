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
  assert.equal(b.image, null); // builds and comps get a drawn picture (card) instead of one icon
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
  assert.match(h, /<meta property="og:image" content="https:\/\/xescugc.github.io\/albion-builds\/s\/img\/b-gank-dps-1.jpg\?v=[0-9a-f]{8}">/);
  assert.match(h, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(h, /<meta name="theme-color" content="#3b82f6">/);
  assert.match(h, /location\.replace\('\.\.\/comp\/gank-dps\/1\/'\)/);
  assert.match(h, /<meta property="og:url" content="https:\/\/xescugc.github.io\/albion-builds\/comp\/gank-dps\/1\/">/);
  assert.ok(!/<DE>/.test(h));
});

test('the committed pages match data/builds.json and index.html (run: node tools/gen-share.js)', () => {
  const root = path.join(__dirname, '..');
  const real = JSON.parse(fs.readFileSync(path.join(root, 'data/builds.json'), 'utf8'));
  const template = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  // Old preview links (s/…html) keep working.
  const want = Share.pages(real).map((p) => [p.name + '.html', Share.html(p, SITE)]);
  const dir = path.join(root, 's');
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.endsWith('.html')).sort(), want.map((w) => w[0]).sort());
  want.forEach(([f, h]) => assert.equal(fs.readFileSync(path.join(dir, f), 'utf8'), h, f));
  // Every screen's clean address is a copy of index.html with its own preview tags.
  Share.sitePages(real).forEach((p) => {
    const file = path.join(root, decodeURIComponent(p.path.split('?')[0]), 'index.html');
    assert.equal(fs.readFileSync(file, 'utf8'), Share.appHtml(template, p, SITE), file);
  });
  assert.equal(fs.readFileSync(path.join(root, '404.html'), 'utf8'), Share.appHtml(template, Share.sitePages(real)[0], SITE, true));
});

test('appHtml swaps the preview block and points relative files at the site root', () => {
  const template = '<head>\n  <!-- share -->\n  <title>x</title>\n  <!-- /share -->\n  <link rel="stylesheet" href="style.css">\n</head>';
  const pages = Share.sitePages(data);
  const home = pages[0];
  assert.equal(home.path, '');
  const b = pages.find((p) => p.path === 'comp/gank-dps/1/');
  const h = Share.appHtml(template, b, SITE);
  assert.match(h, /<base href="\.\.\/\.\.\/\.\.\/">/);
  assert.match(h, /<meta property="og:url" content="https:\/\/xescugc.github.io\/albion-builds\/comp\/gank-dps\/1\/">/);
  assert.match(h, /<title>PATAS &lt;DE&gt; OSO · Tanque · Hacha<\/title>/);
  assert.ok(!h.includes('<title>x</title>'));
  assert.ok(Share.appHtml(template, home, SITE).includes('<base href="./">'));
  assert.ok(Share.appHtml(template, home, SITE, true).includes('<base href="/albion-builds/">'));
  assert.equal(Share.appHtml(Share.appHtml(template, b, SITE), b, SITE), h); // idempotent
  assert.ok(pages.some((p) => p.path === 'matrix/') && pages.some((p) => p.path === 'search/'));
});

test('a build card is the build page: gear in the game layout, then one line of abilities per item', () => {
  const pages = Share.pages(data);
  const c = pages.find((x) => x.name === 'b-gank-dps-0').card;
  assert.equal(c.w, 800);
  const texts = c.items.filter((i) => i.text).map((i) => i.text);
  assert.ok(texts.includes('CAMINALLAMAS'));
  assert.ok(texts.includes('DPS · Fuego · Gank'));
  assert.ok(texts.includes('BUILDS GANK - DPS'));
  assert.equal(c.items.filter((i) => i.box).length, 7 + 3); // game grid (bag head cape / weapon chest offhand / shoes) + weapon, head, chest lines
  const at = (src) => c.items.find((i) => i.src && i.src.includes(src));
  const weapon = at('FIRESTAFF_CRYSTAL'), head = at('HEAD_CLOTH_HELL'), chest = at('ARMOR_LEATHER_SET3');
  assert.ok(head.y < chest.y && head.x === chest.x, 'head above chest');
  assert.ok(weapon.y === chest.y && weapon.x < chest.x, 'weapon left of chest');
  const text = c.items.find((i) => i.text === 'CAMINALLAMAS');
  assert.ok(text.y < head.y, 'title above the gear');
  // Abilities: the weapon's E is known (fixed by the game), the rest unknown "?" in this sample.
  const spells = c.items.filter((i) => i.src && i.src.includes('/spell/'));
  assert.equal(spells.length, 1);
  assert.ok(spells[0].x > chest.x + 2 * chest.s, 'abilities right of the gear');
  assert.ok(c.items.filter((i) => i.text === '?').length >= 3);
  assert.ok(['Q', 'W', 'E', 'D', 'R'].every((k) => c.items.some((i) => i.text === k)));
  c.items.forEach((i) => assert.ok(i.x >= 0 && i.y >= 0 && i.x + (i.s || i.w || 0) <= c.w && i.y + (i.s || 0) <= c.h, JSON.stringify(i)));
  // A two-handed weapon shows greyed out in the off-hand slot, as on the build page.
  const paws = pages.find((x) => x.name === 'b-gank-dps-1').card.items.filter((i) => i.src && i.src.includes('DUALAXE_KEEPER'));
  assert.equal(paws.length, 3); // weapon slot, greyed off-hand, ability line
  assert.ok(paws[1].dim && paws[1].x > paws[0].x && paws[1].y === paws[0].y);
});

test('a comp card groups the weapons by role and grows with the comp', () => {
  const small = Share.pages(data).find((x) => x.name === 'c-gank-dps').card;
  const labels = small.items.filter((i) => i.text).map((i) => i.text);
  assert.ok(labels.includes('Tanque · 1'));
  assert.ok(labels.includes('DPS · 1'));
  assert.ok(labels.indexOf('Tanque · 1') < labels.indexOf('DPS · 1')); // sheet legend order
  const big = {
    comps: [{ id: 'z', name: 'ZVZ', content: 'zvz', builds: Array.from({ length: 24 }, (_, i) =>
      ({ role: 'R' + i, category: ['tank', 'healer', 'dps'][i % 3], weapon: 'T8 Bear Paws' })) }],
  };
  const zc = Share.pages(big).find((x) => x.name === 'c-z').card;
  assert.ok(zc.h > small.h);
  assert.equal(zc.items.filter((i) => i.src).length, 24);
  const huge = { comps: [{ id: 'h', name: 'H', content: 'zvz', builds: Array.from({ length: 41 }, (_, i) =>
    ({ role: 'R' + i, category: 'dps', weapon: 'T8 Bear Paws' })) }] };
  const hc = Share.pages(huge).find((x) => x.name === 'c-h').card;
  assert.equal(hc.items.filter((i) => i.src).length, 41); // a comp shows every build, never "+N"
  assert.ok(!hc.items.some((i) => /^\+/.test(i.text || '')));
  zc.items.forEach((i) => assert.ok(i.x + (i.s || i.w || 0) <= zc.w && i.y + (i.s || 0) <= zc.h, JSON.stringify(i)));
});

test('the committed card pictures are drawn from the current cards (run: node tools/gen-cards.js)', () => {
  const root = path.join(__dirname, '..');
  const real = JSON.parse(fs.readFileSync(path.join(root, 'data/builds.json'), 'utf8'));
  const done = JSON.parse(fs.readFileSync(path.join(root, 's/img/cards.json'), 'utf8'));
  const stale = Share.pages(real).filter((p) => p.card).concat([{ name: 'home', card: Share.homeCard(real) }])
    .filter((p) => done[p.name] !== Share.cardHash(p.card) || !fs.existsSync(path.join(root, 's/img', p.name + '.jpg')))
    .map((p) => p.name);
  assert.deepEqual(stale, []);
});

test('every preview has its own drawn picture; none points at the render service (it fails at size 256)', () => {
  const pages = Share.pages(data);
  pages.forEach((p) => {
    assert.ok(p.card, p.name);
    assert.equal(p.image, null, p.name);
    assert.ok(!/render\.albiononline/.test(Share.html(p, SITE)), p.name);
  });
  const tree = pages.find((p) => p.name === 't-fire').card;
  assert.ok(tree.items.some((i) => i.text === 'Bastón de Caminallamas'.slice(0, 9) + '…' || i.text === 'Bastón de Caminallamas'));
  const act = pages.find((p) => p.name === 'a-gank').card;
  assert.equal(act.items.filter((i) => i.src).length, 2); // one icon per distinct weapon
});

test('home card has one icon per activity, and index.html carries it (run: node tools/gen-share.js)', () => {
  const home = Share.homeCard(data);
  const texts = home.items.filter((i) => i.text).map((i) => i.text);
  assert.ok(texts.includes('Albion Builds · Muspelmheim'));
  assert.ok(texts.includes('Gank'));
  const root = path.join(__dirname, '..');
  const real = JSON.parse(fs.readFileSync(path.join(root, 'data/builds.json'), 'utf8'));
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(index.includes('<meta property="og:image" content="' + SITE + 's/img/home.jpg?v=' + Share.cardHash(Share.homeCard(real)) + '">'));
  assert.ok(index.includes('<meta name="twitter:card" content="summary_large_image">'));
});

test('suggested abilities are drawn with the SUG mark', () => {
  const d = JSON.parse(JSON.stringify(data));
  d.comps[0].builds[1].suggest = { weapon: { q: 'SPEAR_LUNGE' } };
  const c = Share.pages(d).find((x) => x.name === 'b-gank-dps-1').card;
  assert.ok(c.items.some((i) => i.src && i.src.includes('SPEAR_LUNGE')));
  assert.ok(c.items.some((i) => i.ring && i.dashed));
  assert.ok(c.items.some((i) => i.text === 'SUG'));
});
