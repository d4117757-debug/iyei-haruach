// תרחיש 1. כל אות היא אי, נקודה היא ים. שורות אי-זוגיות מוזזות חצי משושה.
// השטחים והמספרים מתערבבים בתוך כל אי, ולכן כל משחק שונה.
export default {
  id: 'first-voyage',
  layout: [
    '. . . . . . . . . .',
    '. M M M . . a a . .',
    '. M M M M . . a . .',
    '. M M M . . . . . .',
    '. M M M . . b . c .',
    '. M M . . b . . c .',
    '. . . . . . . . . .',
  ],
  startRegions: ['M'],
  regions: {
    M: {
      terrains: ['forest', 'forest', 'forest', 'pasture', 'pasture', 'pasture', 'fields', 'fields', 'fields',
        'hills', 'hills', 'hills', 'mountains', 'mountains', 'desert'],
      numbers: [3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11],
    },
    a: { terrains: ['hills', 'fields', 'mountains'], numbers: [4, 8, 11] },
    b: { terrains: ['gold', 'pasture'], numbers: [3, 10] },
    c: { terrains: ['gold', 'forest'], numbers: [5, 9] },
  },
  modules: ['base', 'sea', 'dev', 'trade', 'pirate'],
  // נמלים לכל אזור: any = 3 תמורת 1, שם משאב = 2 תמורת 1. המיקום מוגרל בכל משחק
  ports: { M: ['any', 'any', 'any', 'wood', 'brick', 'sheep', 'grain', 'ore'] },
  islandBonus: 2,
  target: 14,
  targetBy: { 3: 13, 4: 12 },
  players: [2, 4],
};
