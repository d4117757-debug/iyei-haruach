// טיוטה – לא סופי
// תרחיש 4. אי גדול במרכז וארבעה איים קטנים בארבע הפינות. מפה רחבה, מתאימה גם לארבעה שחקנים.
export default {
  id: 'four-winds',
  layout: [
    '. . . . . . . . . . . .',
    '. a a . . . . b b . . .',
    '. a . . M M M . . b . .',
    '. . . M M M M . . . . .',
    '. . . M M M M M . . . .',
    '. . . M M M M . . . . .',
    '. c . . M M M . . d . .',
    '. c c . . . . d d . . .',
    '. . . . . . . . . . . .',
  ],
  startRegions: ['M'],
  regions: {
    M: {
      terrains: ['forest', 'forest', 'forest', 'forest', 'pasture', 'pasture', 'pasture', 'pasture', 'fields', 'fields', 'fields', 'fields',
        'hills', 'hills', 'hills', 'mountains', 'mountains', 'mountains', 'desert'],
      numbers: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
    },
    a: { terrains: ['gold', 'forest', 'hills'], numbers: [4, 9, 11] },
    b: { terrains: ['gold', 'mountains', 'pasture'], numbers: [3, 5, 10] },
    c: { terrains: ['fields', 'hills', 'mountains'], numbers: [5, 8, 10] },
    d: { terrains: ['gold', 'fields', 'forest'], numbers: [4, 6, 9] },
  },
  modules: ['base', 'sea', 'dev', 'trade', 'pirate'],
  ports: { M: ['any', 'any', 'any', 'any', 'wood', 'brick', 'sheep', 'grain', 'ore'] },
  islandBonus: 2,
  target: 14,
  targetBy: { 3: 13, 4: 12 },
  players: [2, 4],
};
