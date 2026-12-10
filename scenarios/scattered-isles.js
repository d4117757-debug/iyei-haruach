// טיוטה – לא סופי
// תרחיש 2. שלושה איים קטנים מפוזרים בים. כל אי מתחיל עם משאבים מעורבים.
export default {
  id: 'scattered-isles',
  layout: [
    '. . . . . . . . . .',
    '. a a . d d . . . .',
    '. a . . d . . . . .',
    '. . . . . . . . . .',
    '. . b b . c c . . .',
    '. . b . . c . . . .',
    '. . . . . . . . . .',
  ],
  startRegions: ['a'],
  regions: {
    a: { terrains: ['forest', 'hills', 'pasture'], numbers: [5, 6, 9] },
    d: { terrains: ['fields', 'gold', 'mountains'], numbers: [4, 8, 10] },
    b: { terrains: ['pasture', 'forest', 'desert'], numbers: [3, 11] },
    c: { terrains: ['fields', 'mountains', 'gold'], numbers: [5, 6, 9] },
  },
  modules: ['base', 'sea', 'dev', 'trade', 'pirate'],
  ports: { a: ['any'], d: ['ore'], b: ['sheep'], c: ['grain'] },
  islandBonus: 2,
  target: 10,
  players: [2, 2],
};
