// טיוטה – לא סופי
// תרחיש 5. אי בית אחד, ומזרחה ממנו ים שלם מכוסה ערפל. מה שמסתתר שם מתגלה רק כשמפליגים אליו.
export default {
  id: 'fog-sea',
  layout: [
    '. . . . . . . . . . .',
    '. H H . F F F F . . .',
    '. H H H . F F F F . .',
    '. H H H . F F F F . .',
    '. H H H . F F F F . .',
    '. H H . F F F F . . .',
    '. . . . . . . . . . .',
  ],
  startRegions: ['H'],
  regions: {
    H: {
      terrains: ['forest', 'forest', 'forest', 'pasture', 'pasture', 'pasture', 'fields', 'fields', 'hills', 'hills',
        'mountains', 'mountains', 'desert'],
      numbers: [3, 4, 4, 5, 6, 6, 8, 8, 9, 10, 10, 11],
    },
    // האזור המוסתר: חלקו ים וחלקו יבשה, והסדר מוגרל בכל משחק
    F: {
      terrains: ['sea', 'sea', 'sea', 'sea', 'sea', 'sea', 'sea', 'sea', 'gold', 'gold', 'forest', 'forest',
        'pasture', 'pasture', 'fields', 'fields', 'hills', 'hills', 'mountains', 'mountains'],
      numbers: [3, 4, 4, 5, 5, 6, 8, 9, 9, 10, 10, 11],
    },
  },
  fog: ['F'],
  modules: ['base', 'fog', 'sea', 'dev', 'trade', 'pirate'],
  ports: { H: ['any', 'any', 'wood', 'sheep', 'brick'] },
  islandBonus: 2,
  target: 12,
  targetBy: { 4: 11 },
  players: [2, 4],
};
