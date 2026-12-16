const test = require('node:test');
const assert = require('node:assert/strict');
const Router = require('../src/router');

test('every route survives a round trip', () => {
  ['#/', '#/tree/Bow', '#/tree/War%20Gloves', '#/activity/ava-roads', '#/comp/gank-dps',
    '#/comp/gank-dps/3', '#/search?q=patas%20de%20oso&tree=Axe', '#/search', '#/matrix']
    .forEach((h) => assert.equal(Router.format(Router.parse(h)), h, h));
});

test('parse gives the view and its params', () => {
  assert.deepEqual(Router.parse('#/tree/War%20Gloves'), { view: 'tree', tree: 'War Gloves' });
  assert.deepEqual(Router.parse('#/comp/gank-dps/3'), { view: 'build', compId: 'gank-dps', index: 3 });
  assert.deepEqual(Router.parse('#/search?q=maza&content=gank'),
    { view: 'search', q: 'maza', filters: { content: 'gank' } });
});

test('empty and unknown hashes go home', () => {
  assert.deepEqual(Router.parse(''), { view: 'home' });
  assert.deepEqual(Router.parse('#'), { view: 'home' });
  assert.deepEqual(Router.parse('#/foo/bar'), { view: 'home' });
});

test('a non-numeric build index falls back to the comp', () => {
  assert.deepEqual(Router.parse('#/comp/x/abc'), { view: 'comp', compId: 'x' });
});

test('old links (#q=… and #view=matrix) still work', () => {
  assert.deepEqual(Router.parse('#q=maracas&tree=Mace'), { view: 'search', q: 'maracas', filters: { tree: 'Mace' } });
  assert.deepEqual(Router.parse('#view=matrix'), { view: 'matrix' });
});

test('a malformed escape in the hash is "not found", not a crash', () => {
  assert.deepEqual(Router.parse('#/tree/100%'), { view: 'notfound' });
  assert.deepEqual(Router.parse('#/comp/%E0%A4%A'), { view: 'notfound' });
});

test('path gives the clean address of a route, relative to the site root', () => {
  assert.equal(Router.path({ view: 'home' }), '');
  assert.equal(Router.path({ view: 'build', compId: 'zvz-kite-s35', index: 0 }), 'comp/zvz-kite-s35/0/');
  assert.equal(Router.path({ view: 'comp', compId: 'gank-dps' }), 'comp/gank-dps/');
  assert.equal(Router.path({ view: 'tree', tree: 'War Gloves' }), 'tree/War%20Gloves/');
  assert.equal(Router.path({ view: 'matrix' }), 'matrix/');
  assert.equal(Router.path({ view: 'search', q: 'arco largo', filters: { content: 'zvz' } }), 'search/?q=arco%20largo&content=zvz');
  assert.equal(Router.path({ view: 'search', q: '', filters: {} }), 'search/');
});

test('fromPath reads a clean address back, with or without the trailing slash', () => {
  const routes = [
    { view: 'home' }, { view: 'build', compId: 'gank-dps', index: 3 }, { view: 'comp', compId: 'gank-dps' },
    { view: 'activity', content: 'group-dungeon' }, { view: 'tree', tree: 'War Gloves' }, { view: 'matrix' },
    { view: 'search', q: 'arco largo', filters: { content: 'zvz' } },
  ];
  routes.forEach((r) => {
    const p = Router.path(r), q = p.indexOf('?');
    assert.deepEqual(Router.fromPath(q < 0 ? p : p.slice(0, q), q < 0 ? '' : p.slice(q)), Router.parse(Router.format(r)));
  });
  assert.deepEqual(Router.fromPath('comp/gank-dps/3', ''), { view: 'build', compId: 'gank-dps', index: 3 });
  assert.deepEqual(Router.fromPath('index.html', ''), { view: 'home' });
  assert.equal(Router.fromPath('nope/x/', '').view, 'notfound');
  assert.equal(Router.fromPath('', '').view, 'home');
});
