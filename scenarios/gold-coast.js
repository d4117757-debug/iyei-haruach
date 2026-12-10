// טיוטה – לא סופי
// תרחיש 3. אי אחד גדול עם שלושה שדות זהב, ומסביבו מים לחקירה.
export default {
  id: 'gold-coast',
  layout: [
    '. . . . . . . . . .',
    '. . G G G . . . . .',
    '. G G G G G . . . .',
    '. . G G G . . . . .',
    '. . . . . . . . . .',
  ],
  startRegions: ['G'],
  regions: {
    G: {
      terrains: ['gold', 'gold', 'gold', 'pasture', 'pasture', 'pasture', 'forest', 'forest', 'hills', 'hills', 'desert'],
      numbers: [3, 4, 4, 5, 6, 8, 9, 9, 10, 11],
    },
  },
  modules: ['base', 'sea', 'dev', 'trade', 'pirate'],
  ports: { G: ['any', 'any', 'sheep', 'wood'] },
  islandBonus: 2,
  target: 12,
  targetBy: { 3: 11 },
  players: [2, 3],
};
