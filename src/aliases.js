(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Aliases = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // [sheet aliases (Spanish/slang), English name, tree]
  const TABLE = [
    [['GOLEM', 'HOJ/GOLEM'], 'Golem / Hand of Justice', 'Hammer'],
    [['MANO JUSTICIA'], 'Hand of Justice', 'Hammer'],
    [['MARTILLO LARGO'], 'Polehammer', 'Hammer'],
    [['MARTILLO CRISTAL'], 'Crystal Hammer', 'Hammer'],
    [['GRAN MARTILLO'], 'Great Hammer', 'Hammer'],
    [['MARTILLO 1H'], 'Hammer', 'Hammer'],
    [['MARTILLOS DE FORJA'], 'Forge Hammers', 'Hammer'],
    [['GUARDABOSQUES'], 'Grovekeeper', 'Hammer'],
    [['MAZA 1H'], 'Mace', 'Mace'],
    [['MAZA PESADA'], 'Heavy Mace', 'Mace'],
    [['MONARCA'], 'Dreadstorm Monarch', 'Mace'],
    [['LECHO'], 'Bedrock Mace', 'Mace'],
    [['JURADORES', 'MARACAS'], 'Oathkeepers', 'Mace'],
    [['INCUBO'], 'Incubus Mace', 'Mace'],
    [['CAMLANN'], 'Camlann Mace', 'Mace'],
    [['GRAN ARCANO', 'GA'], 'Great Arcane Staff', 'Arcane'],
    [['ARCANO 1H'], 'Arcane Staff', 'Arcane'],
    [['OCULTO'], 'Occult Staff', 'Arcane'],
    [['LOCUS'], 'Malevolent Locus', 'Arcane'],
    [['ENIGMATICO'], 'Enigmatic Staff', 'Arcane'],
    [['CANCION'], 'Evensong', 'Arcane'],
    [['BRUJERIA'], 'Witchwork Staff', 'Arcane'],
    [['EXALTADO'], 'Exalted Staff', 'Holy'],
    [['SANTIFICADOR', 'SANTI'], 'Hallowfall', 'Holy'],
    [['CAIDO'], 'Fallen Staff', 'Holy'],
    [['REDENCION'], 'Redemption Staff', 'Holy'],
    [['INFORTUNIO'], 'Blight Staff', 'Nature'],
    [['DESENFRENADO'], 'Rampant Staff', 'Nature'],
    [['NATURE 1H'], 'Nature Staff', 'Nature'],
    [['SALVAJE'], 'Wild Staff', 'Nature'],
    [['MALDICIONES'], 'Cursed artifact staff', 'Cursed'],
    [['MALDI VIDA', 'MALDI DE VIDA'], 'Lifecurse Staff', 'Cursed'],
    [['PUTREFACTO', 'PUTRE'], 'Rotcaller Staff', 'Cursed'],
    [['INVOCADOR OSCURO', 'SC', 'SHADOW'], 'Shadowcaller', 'Cursed'],
    [['PRISMA', 'PERMA'], 'Permafrost Prism', 'Frost'],
    [['CARAMBANOS', 'ICICLE'], 'Icicle Staff', 'Frost'],
    [['GB HIELO'], 'Great Frost Staff', 'Frost'],
    [['ARTICO'], 'Arctic Staff', 'Frost'],
    [['AZUFRE'], 'Brimstone Staff', 'Fire'],
    [['INFERNAL'], 'Infernal Staff', 'Fire'],
    [['FLAMI', 'BLAZING'], 'Blazing Staff', 'Fire'],
    [['FUEGO INCONTROLABLE'], 'Wildfire Staff', 'Fire'],
    [['CAZA ESPIRITUS', 'CAZAPE'], 'Spirithunter', 'Spear'],
    [['GUJA FISURANTE', 'GUJA CRISTAL'], 'Rift Glaive', 'Spear'],
    [['ROMPEREINOS', 'ROMPE'], 'Realmbreaker', 'Axe'],
    [['ALABARDA'], 'Halberd', 'Axe'],
    [['GUADANA INFERNAL'], 'Infernal Scythe', 'Axe'],
    [['PATAS DE OSO'], 'Bear Paws', 'Axe'],
    [['GALATINAS'], 'Galatine Pair', 'Sword'],
    [['TALLADA'], 'Carving Sword', 'Sword'],
    [['PUAS'], 'Spiked Gauntlets', 'War Gloves'],
    [['ARCO LARGO'], 'Longbow', 'Bow'],
    [['LAMENTACIONES', 'LAMENTA'], 'Wailing Bow', 'Bow'],
    [['BADON'], 'Bow of Badon', 'Bow'],
    [['MISTPIERCER', 'PALOMA', 'MP', 'PIERCE'], 'Mistpiercer', 'Bow'],
    [['SUSURRANTE'], 'Whispering Bow', 'Bow'],
    [['ENRAIZADO'], 'Rootbound Staff', 'Shapeshifter'],
    [['MONJE NEGRO'], 'Black Monk Stave', 'Quarterstaff'],
    [['GUADANA DE ALMAS'], 'Soulscythe', 'Quarterstaff'],
    [['AGUILA'], 'Battle Eagle', 'Mount'],
    [['CHARIOT'], 'Chariot', 'Mount'],
    [['PASILLO'], 'Pasillo (unknown)', '?'],
    [['ARBOL'], 'Arbol (unknown)', '?'],
    [['TANK', 'TANQUE'], 'Tank', 'Generic'],
    [['HEAL', 'HEALER', 'HITLER'], 'Healer', 'Generic'],
    [['DPS'], 'DPS', 'Generic'],
  ];

  function normalize(s) {
    return String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }

  // One entry per alias (Spanish aliases + the English name), longest first.
  const ENTRIES = [];
  TABLE.forEach(function (row) {
    const en = row[1];
    const tree = row[2];
    row[0].concat([en]).forEach(function (a) {
      const alias = normalize(a);
      ENTRIES.push({
        alias: alias,
        en: en,
        tree: tree,
        re: new RegExp('(^|[^a-z0-9])' + escapeRe(alias) + '($|[^a-z0-9])'),
      });
    });
  });
  ENTRIES.sort(function (a, b) { return b.alias.length - a.alias.length; });

  function strip(e) {
    return e ? { alias: e.alias, en: e.en, tree: e.tree } : null;
  }

  // Finds the longest alias appearing as whole words inside `text`.
  function resolve(text) {
    const t = normalize(text);
    if (!t) return null;
    return strip(ENTRIES.find(function (e) { return e.re.test(t); }));
  }

  // Exact alias match (used for search queries).
  function lookup(text) {
    const t = normalize(text);
    return strip(ENTRIES.find(function (e) { return e.alias === t; }));
  }

  return { normalize: normalize, resolve: resolve, lookup: lookup, TABLE: TABLE };
});
