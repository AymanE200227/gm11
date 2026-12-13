// Coordinates use the existing course scale. Positive/negative X are authored
// independently. Every foreground lot stays outside the ±29 railway envelope.
const lot = (model, x, z, yaw, scale = 1) => ({ model, x, z, yaw, scale });
const east = -Math.PI / 2;
const west = Math.PI / 2;

export const medinaDistricts = {
  gate: {
    fronts: [
      lot('facade', 49, 12, east - .08, .78),
      lot('terrace', -54, 109, west + .27, .94),
      lot('souq', 57, 167, east - .36),
    ],
    middle: [lot('kasbah', 87, 94, -.24, .98), lot('house', -94, 158, west + .36, .98)],
    streets: [[1, 84, 31], [-1, 151, 18]],
    palms: [[41, 143, 1.07], [-42, 157, .89], [78, 92, .84]],
    towers: [lot('minaret', 72, 142, .12, 1.15), lot('minaret', -88, 97, -.46, .91)],
  },
  railway: {
    fronts: [
      lot('court', -58, 43, west + .17),
      lot('house', 50, 42, east - .18, .92),
      lot('terrace', 58, 123, east - .22, .93),
      lot('facade', -57, 157, west + .32, .87),
    ],
    middle: [lot('bridge', -95, 100, -.37), lot('kasbah', 102, 158, east + .55, 1.09)],
    streets: [[-1, 106, 36], [1, 83, 23]],
    palms: [[39, 14, .92], [-44, 72, 1.05], [70, 147, .81]],
    towers: [lot('minaret', -74, 77, .21, 1.22), lot('minaret', 91, 137, -.48, .89)],
  },
  street: {
    fronts: [
      lot('souq', -53, 27, west + .19, .93),
      lot('court', 59, 86, east + .29, 1.02),
      lot('terrace', -55, 142, west - .25),
      lot('facade', 56, 163, east + .11, .84),
    ],
    middle: [lot('house', -94, 91, .44), lot('bridge', 94, 119, -.27)],
    streets: [[1, 31, 31], [-1, 92, 33]],
    palms: [[42, 59, 1.13], [-39, 113, .93], [83, 150, .75]],
    towers: [lot('minaret', 76, 124, -.18, 1.15), lot('minaret', -99, 58, .25, 1.04)],
  },
  station: {
    fronts: [
      lot('terrace', 55, 22, east + .19, 1.02),
      lot('souq', -55, 80, west -.17, .99),
      lot('court', 61, 143, east + .23, .96),
    ],
    middle: [lot('bridge', 99, 78, .26, 1.04), lot('kasbah', -98, 145, -.3)],
    streets: [[1, 80, 32], [-1, 29, 25]],
    palms: [[39, 106, 1.14], [-42, 137, 1.06], [-72, 44, .79]],
    towers: [lot('minaret', 78, 111, .32, 1.09), lot('minaret', -86, 121, -.43, .87)],
  },
  palace: {
    fronts: [
      lot('court', -59, 32, west -.27, 1.03),
      lot('terrace', 57, 68, east + .24, 1.12),
      lot('house', -51, 139, west + .19, 1.06),
      lot('facade', 52, 159, east -.14, .78),
    ],
    middle: [lot('kasbah', -103, 95, -.27, 1.07), lot('bridge', 94, 129, .19, 1.06)],
    streets: [[-1, 90, 30], [1, 112, 26]],
    palms: [[40, 29, .89], [-41, 93, 1.12], [74, 148, .81]],
    towers: [lot('minaret', -86, 162, .43, 1.09), lot('minaret', 98, 43, -.32, 1.18)],
  },
};

// These masses use their own distant meshes and sit behind the playable blocks.
// Their footprints, rooflines and depths break up the view through the gateway.
export const medinaDistantLots = [
  lot('facadeFar', 47, 617, -.28, 1.14), lot('minaretFar', -53, 636, .31, 1.23),
  lot('facadeFar', -50, 687, .53, 1.22), lot('facadeFar', 88, 548, -.59, 1.08),
  lot('minaretFar', 46, 713, -.27, 1.36), lot('facadeFar', -77, 594, .18, .96),
  lot('minaretFar', -96, 706, .47, 1.27), lot('facadeFar', 73, 695, -.63, 1.25),
];
