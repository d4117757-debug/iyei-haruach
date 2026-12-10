// טיוטה – לא סופי
// תרחיש 6. שני איי בית זהים בגודלם משני צדי הים, וביניהם שלושה איים קטנים שכולם רוצים.
// אין מדבר, ולכן השודד מחכה מחוץ למפה עד ה-7 הראשון.
export default {
  id: 'twin-isles',
  layout: [
    '. . . . . . . . . . . .',
    '. . . . . n n . . . . .',
    '. . W W . . . . . E E .',
    '. W W W . m m . E E E .',
    '. . W W . . . . . E E .',
    '. . . . . s s . . . . .',
    '. . . . . . . . . . . .',
  ],
  startRegions: ['W', 'E'],
  regions: {
    W: { terrains: ['forest', 'forest', 'hills', 'pasture', 'fields', 'fields', 'mountains'], numbers: [4, 5, 6, 8, 9, 10, 11] },
    E: { terrains: ['forest', 'hills', 'hills', 'pasture', 'pasture', 'fields', 'mountains'], numbers: [3, 4, 5, 6, 8, 9, 10] },
    n: { terrains: ['mountains', 'hills'], numbers: [5, 9] },
    m: { terrains: ['gold', 'gold'], numbers: [3, 11] },
    s: { terrains: ['pasture', 'fields'], numbers: [4, 10] },
  },
  modules: ['base', 'sea', 'dev', 'trade', 'pirate'],
  ports: { W: ['any', 'wood', 'ore'], E: ['any', 'sheep', 'brick'], n: ['any'], s: ['grain'] },
  islandBonus: 2,
  target: 12,
  targetBy: { 4: 11 },
  players: [2, 4],
};
