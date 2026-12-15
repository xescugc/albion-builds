(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aliases'));
  else root.Builds = factory(root.Aliases);
})(typeof self !== 'undefined' ? self : this, function (Aliases) {
  'use strict';

  const CATEGORIES = ['caller', 'tank', 'support', 'debuff', 'dps', 'healer', 'mount', 'scout', 'looter'];
  const ITEM_FIELDS = ['weapon', 'offhand', 'head', 'chest', 'shoes', 'cape', 'food', 'potion', 'mount'];

  function validate(data) {
    if (!data || !Array.isArray(data.comps)) return ['data.comps must be an array'];
    const errors = [];
    const ids = new Set();
    data.comps.forEach(function (c, i) {
      const where = 'comps[' + i + ']';
      if (!c.id) errors.push(where + ': missing id');
      else if (ids.has(c.id)) errors.push(where + ': duplicate id "' + c.id + '"');
      else ids.add(c.id);
      if (!c.name) errors.push(where + ': missing name');
      if (!c.content) errors.push(where + ': missing content');
      if (!Array.isArray(c.builds) || c.builds.length === 0) {
        errors.push(where + ': builds must be a non-empty array');
        return;
      }
      c.builds.forEach(function (b, j) {
        const w = where + '.builds[' + j + ']';
        if (!b.role) errors.push(w + ': missing role');
        if (!b.weapon && !b.mount) errors.push(w + ': needs a weapon or a mount');
        if (CATEGORIES.indexOf(b.category) === -1) {
          errors.push(w + ': category must be one of ' + CATEGORIES.join(', '));
        }
        (b.verify || []).forEach(function (f) {
          if (ITEM_FIELDS.indexOf(f) === -1) errors.push(w + ': verify field "' + f + '" is not an item field');
        });
        if (b.party !== undefined && !(Array.isArray(b.party) && b.party.every(Number.isInteger))) {
          errors.push(w + ': party must be an array of integers');
        }
      });
    });
    return errors;
  }

  return { validate: validate, CATEGORIES: CATEGORIES, ITEM_FIELDS: ITEM_FIELDS };
});
