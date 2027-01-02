// Map (terrain) data. Coordinates live in a 1000 x 1600 board space.
// Blue H.Q. are always at the top of the data, red at the bottom; the board is
// rotated for the blue player so everyone sees their own H.Q. at the bottom.
//
// node: { x, y, hq?: 'red'|'blue', special?: string, allow?: number[] }
//   special: 'retreat' | 'draw' | 'push' | 'revive' | 'snipe' | 'mystery' | 'pick' | 'shield' | 'restrict'
//   allow:   strengths allowed on a restricted base / H.Q. (the joker is always allowed)
// regions: { ring: [nodeIds around the closed zone, in order], medals }

export const SPECIALS = {
  retreat: { name: 'Fort Tower', text: 'You may return 1 of your other visible Troops on the Terrain to your rack.' },
  draw: { name: 'Cloud Temple', text: 'You may draw 1 Troop from your reserve.' },
  push: { name: 'Toy Volcano', text: 'You may push 1 visible enemy Troop adjacent to this base onto a base adjacent to where it stood (placement rules ignored).' },
  revive: { name: 'Jack-o\'-Lantern', text: 'You may return 1 of your Troops from the discard to your rack.' },
  snipe: { name: 'Lookout Post', text: 'Point to 1 Troop on your opponent\'s rack. They cannot place it on their next turn.' },
  ice: { name: 'Ice Castle', text: 'Freezes 1 random card in your opponent\'s hand. They cannot play it on their next turn.' }, // (a Lookout Post that picks by luck: `freeze`)
  rose: { name: 'Rose Castle', text: 'The rose blooms, and may bring 1 Troop of your choice from your discard pile back to your hand.' },
  carpet: { name: 'Golden Palace', text: 'A magic carpet may bring 1 Troop of your choice from your discard pile back to your hand.' },
  hair: { name: 'Rapunzel\'s Tower', text: 'Lassoes 1 random card from your opponent\'s hand into the tower. They get it back after their next turn.' },
  mystery: { name: 'Mystery Tower', text: 'Gives you 1 of 3 random abilities.' },
  pick: { name: 'Pantry Burrow', text: 'A gold ring waits here. You may use it to see your opponent\'s hand and choose 1 Troop to discard.' },
  shield: { name: 'Force Field', text: 'Troop effects are not applied on this base.' },
  restrict: { name: 'Float Ring', text: 'Only Troops with the listed strengths (or the joker) can be placed here.' },
};

const M = [];

// 1. Backyard Fort ------------------------------------------------------------
M.push({
  id: 'fort', name: 'Backyard Fort', theme: 'fort', objective: 7,
  blurb: 'Fort Towers let you pull a Troop back to your rack.',
  nodes: {
    HB: { x: 500, y: 130, hq: 'blue' },
    L0: { x: 160, y: 150 }, R0: { x: 840, y: 150 },
    M1: { x: 370, y: 380 }, N1: { x: 630, y: 380 },
    L1: { x: 140, y: 510, special: 'retreat' }, R1: { x: 860, y: 510, special: 'retreat' },
    L2: { x: 200, y: 800 }, C2: { x: 500, y: 800 }, R2: { x: 800, y: 800 },
    L3: { x: 140, y: 1090, special: 'retreat' }, R3: { x: 860, y: 1090, special: 'retreat' },
    M3: { x: 370, y: 1220 }, N3: { x: 630, y: 1220 },
    L4: { x: 160, y: 1450 }, R4: { x: 840, y: 1450 },
    HR: { x: 500, y: 1470, hq: 'red' },
  },
  edges: [
    ['HB', 'L0'], ['HB', 'R0'], ['L0', 'M1'], ['R0', 'N1'], ['M1', 'L1'], ['N1', 'R1'],
    ['M1', 'L2'], ['M1', 'C2'], ['N1', 'C2'], ['N1', 'R2'], ['L1', 'L2'], ['R1', 'R2'],
    ['M3', 'L2'], ['M3', 'C2'], ['N3', 'C2'], ['N3', 'R2'], ['L3', 'L2'], ['R3', 'R2'],
    ['M3', 'L3'], ['N3', 'R3'], ['L4', 'M3'], ['R4', 'N3'], ['HR', 'L4'], ['HR', 'R4'],
  ],
  regions: [
    { ring: ['HB', 'L0', 'M1', 'C2', 'N1', 'R0'], medals: 3, x: 500, y: 500 },
    { ring: ['M1', 'L1', 'L2'], medals: 1, x: 250, y: 540 },
    { ring: ['N1', 'R1', 'R2'], medals: 1, x: 750, y: 540 },
    { ring: ['L2', 'M1', 'C2', 'M3'], medals: 2 },
    { ring: ['C2', 'N1', 'R2', 'N3'], medals: 2 },
    { ring: ['M3', 'L3', 'L2'], medals: 1, x: 250, y: 1060 },
    { ring: ['N3', 'R3', 'R2'], medals: 1, x: 750, y: 1060 },
    { ring: ['HR', 'L4', 'M3', 'C2', 'N3', 'R4'], medals: 3, x: 500, y: 1100 },
  ],
});

// Backyard Fort, 2D: the same board seen straight down, with the same standing toys on it
// (chosen with the 2D toggle on the fort's card in the map picker; not listed on its own).
M.push({ ...JSON.parse(JSON.stringify(M[0])), id: 'fort2d', flat: true, hidden: true });

// 2. Candy Clouds -------------------------------------------------------------
M.push({
  id: 'clouds', name: 'Candy Clouds', theme: 'clouds', objective: 8,
  blurb: 'Cloud Temples give you an extra draw.',
  specialNames: { draw: 'Cloud Temple' },
  nodes: {
    HB: { x: 500, y: 110, hq: 'blue' },
    L0: { x: 110, y: 260 }, L1: { x: 110, y: 530 }, L2: { x: 110, y: 800 }, L3: { x: 110, y: 1070 }, L4: { x: 110, y: 1340 },
    R0: { x: 890, y: 260 }, R1: { x: 890, y: 530 }, R2: { x: 890, y: 800 }, R3: { x: 890, y: 1070 }, R4: { x: 890, y: 1340 },
    S1: { x: 500, y: 395, special: 'draw' }, S2: { x: 500, y: 665, special: 'draw' },
    S3: { x: 500, y: 935, special: 'draw' }, S4: { x: 500, y: 1205, special: 'draw' },
    HR: { x: 500, y: 1490, hq: 'red' },
  },
  edges: [
    ['HB', 'L0'], ['HB', 'R0'], ['HR', 'L4'], ['HR', 'R4'],
    ['L0', 'L1'], ['L1', 'L2'], ['L2', 'L3'], ['L3', 'L4'], ['R0', 'R1'], ['R1', 'R2'], ['R2', 'R3'], ['R3', 'R4'],
    ['L0', 'S1'], ['L1', 'S1'], ['L1', 'S2'], ['L2', 'S2'], ['L2', 'S3'], ['L3', 'S3'], ['L3', 'S4'], ['L4', 'S4'],
    ['R0', 'S1'], ['R1', 'S1'], ['R1', 'S2'], ['R2', 'S2'], ['R2', 'S3'], ['R3', 'S3'], ['R3', 'S4'], ['R4', 'S4'],
  ],
  regions: [
    { ring: ['HB', 'L0', 'S1', 'R0'], medals: 1 },
    { ring: ['L0', 'S1', 'L1'], medals: 1 }, { ring: ['R0', 'S1', 'R1'], medals: 1 },
    { ring: ['S1', 'L1', 'S2', 'R1'], medals: 2 },
    { ring: ['L1', 'S2', 'L2'], medals: 1 }, { ring: ['R1', 'S2', 'R2'], medals: 1 },
    { ring: ['S2', 'L2', 'S3', 'R2'], medals: 2 },
    { ring: ['L2', 'S3', 'L3'], medals: 1 }, { ring: ['R2', 'S3', 'R3'], medals: 1 },
    { ring: ['S3', 'L3', 'S4', 'R3'], medals: 2 },
    { ring: ['L3', 'S4', 'L4'], medals: 1 }, { ring: ['R3', 'S4', 'R4'], medals: 1 },
    { ring: ['HR', 'L4', 'S4', 'R4'], medals: 1 },
  ],
});

// 3. Lava Sandbox -------------------------------------------------------------
M.push({
  id: 'lava', name: 'Lava Sandbox', theme: 'lava', objective: 7,
  blurb: 'Toy Volcanoes shove enemy Troops around.',
  nodes: {
    HB: { x: 850, y: 160, hq: 'blue' },
    a: { x: 150, y: 160 }, b: { x: 520, y: 160 },
    p1: { x: 110, y: 480, special: 'push' }, c: { x: 520, y: 480 }, d: { x: 850, y: 480 },
    e: { x: 130, y: 800 }, f: { x: 500, y: 800 }, g: { x: 870, y: 800 },
    h: { x: 150, y: 1120 }, i: { x: 480, y: 1120 }, p2: { x: 890, y: 1120, special: 'push' },
    j: { x: 480, y: 1440 }, k: { x: 850, y: 1440 },
    HR: { x: 150, y: 1440, hq: 'red' },
  },
  edges: [
    ['a', 'b'], ['b', 'HB'], ['a', 'p1'], ['p1', 'c'], ['p1', 'e'], ['b', 'c'], ['b', 'd'], ['HB', 'd'],
    ['c', 'f'], ['d', 'g'], ['e', 'f'], ['f', 'g'],
    ['k', 'j'], ['j', 'HR'], ['k', 'p2'], ['p2', 'i'], ['p2', 'g'], ['j', 'i'], ['j', 'h'], ['HR', 'h'],
    ['i', 'f'], ['h', 'e'],
  ],
  regions: [
    { ring: ['a', 'b', 'c', 'p1'], medals: 2 },
    { ring: ['p1', 'c', 'f', 'e'], medals: 2 },
    { ring: ['b', 'd', 'g', 'f', 'c'], medals: 3, x: 690, y: 640 },
    { ring: ['f', 'g', 'p2', 'i'], medals: 2 },
    { ring: ['i', 'p2', 'k', 'j'], medals: 2 },
    { ring: ['e', 'f', 'i', 'j', 'h'], medals: 3, x: 310, y: 960 },
  ],
});

// 4. Haunted Attic ------------------------------------------------------------
M.push({
  id: 'attic', name: 'Haunted Graveyard', theme: 'attic', objective: 7,
  blurb: 'Jack-o\'-Lanterns bring a fallen Troop back.',
  nodes: {
    HB: { x: 840, y: 140, hq: 'blue' },
    a: { x: 300, y: 140 }, b: { x: 540, y: 360 },
    p1: { x: 130, y: 360, special: 'revive' }, p2: { x: 860, y: 360, special: 'revive' },
    c: { x: 320, y: 580 }, d: { x: 690, y: 570 },
    L: { x: 120, y: 800 }, M: { x: 500, y: 800 }, R: { x: 880, y: 800 },
    e: { x: 310, y: 1030 }, f: { x: 680, y: 1020 },
    p3: { x: 140, y: 1240, special: 'revive' }, p4: { x: 870, y: 1240, special: 'revive' },
    g: { x: 460, y: 1240 }, j: { x: 700, y: 1460 },
    HR: { x: 160, y: 1460, hq: 'red' },
  },
  edges: [
    ['a', 'HB'], ['a', 'p1'], ['a', 'c'], ['a', 'b'], ['HB', 'b'], ['b', 'p2'], ['b', 'd'], ['p1', 'c'], ['p2', 'd'], ['c', 'd'],
    ['c', 'L'], ['c', 'M'], ['d', 'M'], ['d', 'R'],
    ['j', 'HR'], ['j', 'p4'], ['j', 'f'], ['j', 'g'], ['HR', 'g'], ['g', 'p3'], ['g', 'e'], ['p4', 'f'], ['p3', 'e'], ['f', 'e'],
    ['f', 'R'], ['f', 'M'], ['e', 'M'], ['e', 'L'],
  ],
  regions: [
    { ring: ['a', 'p1', 'c'], medals: 1 },
    { ring: ['a', 'b', 'd', 'c'], medals: 2 },
    { ring: ['b', 'p2', 'd'], medals: 1 },
    { ring: ['c', 'd', 'M'], medals: 1 },
    { ring: ['L', 'c', 'M', 'e'], medals: 2 },
    { ring: ['d', 'R', 'f', 'M'], medals: 2 },
    { ring: ['e', 'M', 'f'], medals: 1 },
    { ring: ['g', 'p3', 'e'], medals: 1 },
    { ring: ['j', 'g', 'e', 'f'], medals: 2 },
    { ring: ['j', 'p4', 'f'], medals: 1 },
  ],
});

// The graveyard's 2D map, like the fort's: the same toys on a picture seen from above.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'attic'))), id: 'attic2d', art: 2, flat: true, hidden: true }); // art = which drawing of the board: attic2d-r2.webp

// 5. Bathtub Bay (asymmetric: blue has 2 H.Q., red has 1) ----------------------
M.push({
  id: 'bay', name: 'Bathtub Bay', theme: 'bay', objective: 5,
  blurb: 'No special bases, but Blue has two H.Q. and Red only one.',
  nodes: {
    HB1: { x: 850, y: 190, hq: 'blue' }, HB2: { x: 140, y: 190, hq: 'blue' },
    n12: { x: 490, y: 150 },
    n11: { x: 340, y: 450 }, n10: { x: 590, y: 520 }, n9: { x: 850, y: 520 },
    n8: { x: 130, y: 640 },
    n7: { x: 510, y: 810 }, n6: { x: 850, y: 810 },
    n5: { x: 120, y: 990 },
    n3: { x: 520, y: 1130 }, n2: { x: 850, y: 1130 },
    n4: { x: 240, y: 1300 }, n1: { x: 860, y: 1410 },
    HR: { x: 520, y: 1450, hq: 'red' },
  },
  edges: [
    ['HR', 'n1'], ['HR', 'n3'], ['n1', 'n2'], ['n2', 'n3'], ['n3', 'n4'], ['n4', 'n5'], ['n4', 'n11'],
    ['n2', 'n6'], ['n3', 'n7'], ['n6', 'n7'], ['n6', 'n10'], ['n7', 'n11'], ['n5', 'n8'], ['n8', 'n11'],
    ['n8', 'HB2'], ['n9', 'n10'], ['n9', 'HB1'], ['n10', 'n12'], ['n11', 'n12'], ['HB1', 'n12'],
  ],
  regions: [
    { ring: ['HR', 'n1', 'n2', 'n3'], medals: 1 },
    { ring: ['n2', 'n3', 'n7', 'n6'], medals: 2 },
    { ring: ['n3', 'n4', 'n11', 'n7'], medals: 2 },
    { ring: ['n4', 'n5', 'n8', 'n11'], medals: 2 },
    { ring: ['n6', 'n7', 'n11', 'n12', 'n10'], medals: 3 },
    { ring: ['n9', 'n10', 'n12', 'HB1'], medals: 1 },
  ],
});

// 6. Sandpit Trenches ---------------------------------------------------------
M.push({
  id: 'trenches', name: 'Sandpit Trenches', theme: 'trenches', objective: 8,
  blurb: 'Lookout Posts pin down a Troop in your opponent\'s hand.',
  nodes: {
    HB: { x: 500, y: 130, hq: 'blue' },
    a: { x: 200, y: 150 }, b: { x: 800, y: 150 },
    c: { x: 210, y: 410 }, s1: { x: 500, y: 410, special: 'snipe' }, d: { x: 790, y: 410 },
    e: { x: 110, y: 800, special: 'snipe' }, f: { x: 365, y: 800 }, g: { x: 635, y: 800 }, h: { x: 890, y: 800, special: 'snipe' },
    i: { x: 210, y: 1190 }, s2: { x: 500, y: 1190, special: 'snipe' }, j: { x: 790, y: 1190 },
    k: { x: 200, y: 1450 }, l: { x: 800, y: 1450 },
    HR: { x: 500, y: 1470, hq: 'red' },
  },
  edges: [
    ['HB', 'a'], ['HB', 'b'], ['a', 'c'], ['b', 'd'], ['c', 's1'], ['s1', 'd'],
    ['c', 'e'], ['c', 'f'], ['s1', 'f'], ['s1', 'g'], ['d', 'g'], ['d', 'h'],
    ['i', 'e'], ['i', 'f'], ['s2', 'f'], ['s2', 'g'], ['j', 'g'], ['j', 'h'],
    ['i', 's2'], ['s2', 'j'], ['k', 'i'], ['l', 'j'], ['HR', 'k'], ['HR', 'l'],
  ],
  regions: [
    { ring: ['HB', 'a', 'c', 's1', 'd', 'b'], medals: 3, x: 500, y: 290 },
    { ring: ['c', 's1', 'f'], medals: 1, x: 360, y: 530 },
    { ring: ['s1', 'd', 'g'], medals: 1, x: 640, y: 530 },
    { ring: ['c', 'e', 'i', 'f'], medals: 2, x: 240, y: 800 },
    { ring: ['s1', 'f', 's2', 'g'], medals: 2 },
    { ring: ['d', 'g', 'j', 'h'], medals: 2, x: 760, y: 800 },
    { ring: ['i', 'f', 's2'], medals: 1, x: 360, y: 1070 },
    { ring: ['s2', 'g', 'j'], medals: 1, x: 640, y: 1070 },
    { ring: ['HR', 'k', 'i', 's2', 'j', 'l'], medals: 3, x: 500, y: 1310 },
  ],
});

// 7. Kiddie Pool (placement restrictions) ---------------------------------------
M.push({
  id: 'pool', name: 'Kiddie Pool', theme: 'pool', objective: 6, art: '2',
  blurb: 'Float Rings and one H.Q. per side only accept certain strengths.',
  nodes: {
    HB1: { x: 130, y: 130, hq: 'blue', allow: [6, 7] }, HB2: { x: 870, y: 130, hq: 'blue' },
    a: { x: 500, y: 140 },
    b: { x: 140, y: 430 }, c: { x: 500, y: 430 }, d: { x: 860, y: 410, special: 'restrict', allow: [1, 2] },
    e: { x: 130, y: 690, special: 'restrict', allow: [3, 4, 5] }, g: { x: 860, y: 670 },
    f: { x: 500, y: 800, special: 'restrict', allow: [6, 7] },
    h: { x: 140, y: 930 }, i: { x: 870, y: 910, special: 'restrict', allow: [3, 4, 5] },
    j: { x: 140, y: 1190, special: 'restrict', allow: [1, 2] }, k: { x: 500, y: 1170 }, l: { x: 860, y: 1170 },
    m: { x: 500, y: 1460 },
    HR1: { x: 130, y: 1470, hq: 'red' }, HR2: { x: 870, y: 1470, hq: 'red', allow: [6, 7] },
  },
  edges: [
    ['a', 'c'], ['a', 'd'], ['a', 'HB2'], ['HB1', 'c'], ['b', 'c'], ['c', 'd'],
    ['b', 'e'], ['b', 'f'], ['c', 'f'], ['d', 'g'], ['g', 'f'], ['e', 'h'],
    ['m', 'k'], ['m', 'j'], ['m', 'HR1'], ['HR2', 'k'], ['l', 'k'], ['k', 'j'],
    ['l', 'i'], ['l', 'f'], ['k', 'f'], ['j', 'h'], ['h', 'f'], ['i', 'g'],
  ],
  regions: [
    { ring: ['a', 'c', 'd'], medals: 1 },
    { ring: ['b', 'c', 'f'], medals: 1 },
    { ring: ['c', 'd', 'g', 'f'], medals: 2 },
    { ring: ['b', 'e', 'h', 'f'], medals: 2, x: 290, y: 690 },
    { ring: ['l', 'i', 'g', 'f'], medals: 2, x: 710, y: 910 },
    { ring: ['k', 'j', 'h', 'f'], medals: 2 },
    { ring: ['l', 'k', 'f'], medals: 1 },
    { ring: ['m', 'k', 'j'], medals: 1 },
  ],
});

// 8. Rocket Room (anti-effect bases) -------------------------------------------
M.push({
  id: 'rocket', name: 'Rocket Room', theme: 'rocket', objective: 7,
  blurb: 'Force Fields switch off Troop effects.',
  nodes: {
    HB: { x: 880, y: 140, hq: 'blue' },
    a: { x: 110, y: 130 }, b: { x: 545, y: 265 },
    c: { x: 110, y: 500 }, e: { x: 490, y: 575 }, d: { x: 890, y: 490 },
    x1: { x: 280, y: 800, special: 'shield' }, x2: { x: 500, y: 800, special: 'shield' }, x3: { x: 720, y: 800, special: 'shield' },
    g: { x: 110, y: 1110 }, f: { x: 510, y: 1025 }, h: { x: 890, y: 1100 },
    i: { x: 455, y: 1335 }, j: { x: 890, y: 1470 },
    HR: { x: 120, y: 1460, hq: 'red' },
  },
  edges: [
    ['HB', 'a'], ['HB', 'b'], ['a', 'c'], ['a', 'e'], ['b', 'e'], ['b', 'd'], ['c', 'e'], ['d', 'e'],
    ['c', 'x1'], ['e', 'x1'], ['e', 'x2'], ['e', 'x3'], ['d', 'x3'], ['x1', 'x2'], ['x2', 'x3'],
    ['HR', 'j'], ['HR', 'i'], ['j', 'h'], ['j', 'f'], ['i', 'f'], ['i', 'g'], ['h', 'f'], ['g', 'f'],
    ['h', 'x3'], ['f', 'x1'], ['f', 'x2'], ['f', 'x3'], ['g', 'x1'],
  ],
  regions: [
    { ring: ['a', 'HB', 'b', 'e'], medals: 1, x: 400, y: 250 },
    { ring: ['a', 'e', 'c'], medals: 1 },
    { ring: ['b', 'd', 'e'], medals: 1 },
    { ring: ['c', 'e', 'x1'], medals: 1 },
    { ring: ['d', 'x3', 'e'], medals: 1 },
    { ring: ['e', 'x1', 'x2'], medals: 1 },
    { ring: ['e', 'x2', 'x3'], medals: 1 },
    { ring: ['f', 'x1', 'x2'], medals: 1 },
    { ring: ['f', 'x2', 'x3'], medals: 1 },
    { ring: ['g', 'f', 'x1'], medals: 1 },
    { ring: ['h', 'x3', 'f'], medals: 1 },
    { ring: ['g', 'f', 'i'], medals: 1 },
    { ring: ['f', 'h', 'j'], medals: 1 },
    { ring: ['HR', 'i', 'f', 'j'], medals: 1, x: 600, y: 1350 },
  ],
});

// 9. Burrow Hollow (cozy hill country) -------------------------------------------
M.push({
  id: 'hills', name: 'Burrow Hollow', theme: 'hills', objective: 7,
  blurb: 'Pantry Burrows hold a gold ring: see your opponent\'s hand and discard a Troop.',
  nodes: {
    HB: { x: 500, y: 110, hq: 'blue' },
    a: { x: 200, y: 270 }, b: { x: 800, y: 270 },
    c: { x: 500, y: 400 },
    d: { x: 160, y: 600, special: 'pick' }, e: { x: 840, y: 600 },
    f: { x: 380, y: 800 }, g: { x: 620, y: 800 },
    h: { x: 160, y: 1000 }, i: { x: 840, y: 1000, special: 'pick' },
    j: { x: 500, y: 1200 },
    k: { x: 200, y: 1330 }, l: { x: 800, y: 1330 },
    HR: { x: 500, y: 1490, hq: 'red' },
  },
  edges: [
    ['HB', 'a'], ['HB', 'b'], ['a', 'c'], ['b', 'c'], ['a', 'd'], ['b', 'e'],
    ['c', 'f'], ['c', 'g'], ['d', 'f'], ['e', 'g'], ['f', 'g'], ['d', 'h'], ['e', 'i'],
    ['h', 'f'], ['i', 'g'], ['f', 'j'], ['g', 'j'], ['h', 'k'], ['i', 'l'],
    ['k', 'j'], ['l', 'j'], ['HR', 'k'], ['HR', 'l'],
  ],
  regions: [
    { ring: ['HB', 'a', 'c', 'b'], medals: 2 },
    { ring: ['a', 'd', 'f', 'c'], medals: 2 },
    { ring: ['b', 'c', 'g', 'e'], medals: 2 },
    { ring: ['c', 'f', 'g'], medals: 1 },
    { ring: ['d', 'h', 'f'], medals: 1 },
    { ring: ['e', 'g', 'i'], medals: 1 },
    { ring: ['f', 'j', 'g'], medals: 1 },
    { ring: ['h', 'k', 'j', 'f'], medals: 2 },
    { ring: ['i', 'g', 'j', 'l'], medals: 2 },
    { ring: ['HR', 'k', 'j', 'l'], medals: 2 },
  ],
});

// 10. Skyhoop Stadium (sky-sport arena) -------------------------------------------
M.push({
  id: 'stadium', name: 'Skyhoop Stadium', theme: 'stadium', objective: 7,
  blurb: 'Viewing Towers give you a random ability.',
  specialNames: { mystery: 'Viewing Tower' },
  nodes: {
    HB: { x: 500, y: 110, hq: 'blue' },
    a: { x: 230, y: 270 }, b: { x: 770, y: 270 },
    c: { x: 500, y: 420 },
    d: { x: -43, y: 560, special: 'mystery' }, e: { x: 1043, y: 560, special: 'mystery' },
    L: { x: 110, y: 800 }, m: { x: 500, y: 800 }, R: { x: 890, y: 800 },
    f: { x: -43, y: 1040, special: 'mystery' }, g: { x: 1043, y: 1040, special: 'mystery' },
    j: { x: 500, y: 1180 },
    k: { x: 230, y: 1330 }, l: { x: 770, y: 1330 },
    HR: { x: 500, y: 1490, hq: 'red' },
  },
  edges: [
    ['HB', 'a'], ['HB', 'b'], ['a', 'c'], ['b', 'c'], ['a', 'd'], ['b', 'e'],
    ['c', 'm'], ['d', 'm'], ['e', 'm'], ['d', 'L'], ['e', 'R'], ['L', 'f'], ['R', 'g'],
    ['f', 'm'], ['g', 'm'], ['j', 'm'], ['f', 'k'], ['g', 'l'], ['k', 'j'], ['l', 'j'],
    ['HR', 'k'], ['HR', 'l'],
  ],
  regions: [
    { ring: ['HB', 'a', 'c', 'b'], medals: 2 },
    { ring: ['a', 'd', 'm', 'c'], medals: 2 },
    { ring: ['b', 'c', 'm', 'e'], medals: 2 },
    { ring: ['d', 'L', 'f', 'm'], medals: 2, x: 275, y: 800 },
    { ring: ['e', 'R', 'g', 'm'], medals: 2, x: 725, y: 800 },
    { ring: ['f', 'k', 'j', 'm'], medals: 2 },
    { ring: ['g', 'm', 'j', 'l'], medals: 2 },
    { ring: ['HR', 'k', 'j', 'l'], medals: 2 },
  ],
});

// Winter Wonderland: a 3D snowy village with the Haunted Graveyard's layout and rules.
M.push({
  id: 'winter', name: 'Winter Wonderland', theme: 'winter', objective: 7,
  specialNames: { revive: 'Christmas Tree' },
  blurb: 'Christmas Trees bring a fallen Troop back.',
  nodes: {
    HB: { x: 840, y: 140, hq: 'blue' },
    a: { x: 300, y: 140 }, b: { x: 540, y: 360 },
    p1: { x: 130, y: 360, special: 'revive' }, p2: { x: 860, y: 360, special: 'revive' },
    c: { x: 320, y: 580 }, d: { x: 690, y: 570 },
    L: { x: 120, y: 800 }, M: { x: 500, y: 800 }, R: { x: 880, y: 800 },
    e: { x: 310, y: 1030 }, f: { x: 680, y: 1020 },
    p3: { x: 140, y: 1240, special: 'revive' }, p4: { x: 870, y: 1240, special: 'revive' },
    g: { x: 460, y: 1240 }, j: { x: 700, y: 1460 },
    HR: { x: 160, y: 1460, hq: 'red' },
  },
  edges: [
    ['a', 'HB'], ['a', 'p1'], ['a', 'c'], ['a', 'b'], ['HB', 'b'], ['b', 'p2'], ['b', 'd'], ['p1', 'c'], ['p2', 'd'], ['c', 'd'],
    ['c', 'L'], ['c', 'M'], ['d', 'M'], ['d', 'R'],
    ['j', 'HR'], ['j', 'p4'], ['j', 'f'], ['j', 'g'], ['HR', 'g'], ['g', 'p3'], ['g', 'e'], ['p4', 'f'], ['p3', 'e'], ['f', 'e'],
    ['f', 'R'], ['f', 'M'], ['e', 'M'], ['e', 'L'],
  ],
  regions: [
    { ring: ['a', 'p1', 'c'], medals: 1 },
    { ring: ['a', 'b', 'd', 'c'], medals: 2 },
    { ring: ['b', 'p2', 'd'], medals: 1 },
    { ring: ['c', 'd', 'M'], medals: 1 },
    { ring: ['L', 'c', 'M', 'e'], medals: 2 },
    { ring: ['d', 'R', 'f', 'M'], medals: 2 },
    { ring: ['e', 'M', 'f'], medals: 1 },
    { ring: ['g', 'p3', 'e'], medals: 1 },
    { ring: ['j', 'g', 'e', 'f'], medals: 2 },
    { ring: ['j', 'p4', 'f'], medals: 1 },
  ],
});

// Its 2D map is a picture drawn at the 3D map's own angle (tilted), so toys stand on it just as they do there.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'winter'))), id: 'winter2d', flat: true, tilted: true, hidden: true });
// Battlefield's too; its base symbols are part of the picture (painted).
// room = always in view, so long discard columns stay clear of the outer towers.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'trenches'))), id: 'trenches2d', flat: true, tilted: true, painted: true, room: [100, 1500], hidden: true });
// Station Metal-X's likewise.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'rocket'))), id: 'rocket2d', flat: true, tilted: true, painted: true, room: [60, 1540], hidden: true });
// Caribbean Sea in 2D: Blue's end is a supplied picture, Red's is put together from its pieces.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'bay'))), id: 'bay2d', flat: true, tilted: true, room: [60, 1540], hidden: true });
// The Shire's.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'hills'))), id: 'hills2d', flat: true, tilted: true, room: [60, 1540], hidden: true });
// The Quidditch pitch's; its ? signs are part of the picture.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'stadium'))), id: 'stadium2d', art: 2, flat: true, tilted: true, painted: true, hidden: true });

// The City of Clouds'; toys stand at the temples' doors.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'clouds'))), id: 'clouds2d', art: 3, flat: true, tilted: true, hidden: true });
// The Kiddie Pool's; its duck signs are part of the picture. tall = the part always in view, top to bottom.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'pool'))), id: 'pool2d', art: '', flat: true, tilted: true, painted: true, tall: [0, 1682], room: [60, 1540], hidden: true });

// The Volcanic Jungle's; its arrow signs are part of the picture.
M.push({ ...JSON.parse(JSON.stringify(M.find((m) => m.id === 'lava'))), id: 'lava2d', art: '-2', flat: true, tilted: true, painted: true, tall: [-55, 1560], room: [100, 1500], hidden: true });

// Princesses: Castle Field's bases, paths and areas; the four Towers are princesses' castles. From either end each castle keeps its base.
M.push({ ...JSON.parse(JSON.stringify(M[0])), id: 'princess', name: 'Princesses', theme: 'princess', blurb: 'Two castles bring back one of your discards. One freezes a card, and one lassoes a card.', freeze: true });
Object.assign(M.at(-1).nodes.R1, { special: 'snipe', look: 'ice' }); Object.assign(M.at(-1).nodes.L3, { special: 'snipe', look: 'hair' }); // both keep a card from being played; `freeze`: luck decides which
Object.assign(M.at(-1).nodes.R3, { special: 'revive', look: 'carpet' }); Object.assign(M.at(-1).nodes.L1, { special: 'revive', look: 'rose' });
M.push({ ...JSON.parse(JSON.stringify(M.at(-1))), id: 'princess2d', flat: true, tilted: true, tall: [-32, 1592], hidden: true });

// A map can give its special bases a themed name (same effect).
export const lookOf = (m, type, node) => m?.nodes[node]?.look || type;
export const specialName = (m, t, node, type = lookOf(m, t, node)) => m?.specialNames?.[type] || SPECIALS[type]?.name;

// Derived data ----------------------------------------------------------------
for (const m of M) {
  m.adj = {};
  for (const id in m.nodes) m.adj[id] = [];
  for (const [u, v] of m.edges) { m.adj[u].push(v); m.adj[v].push(u); }
  m.hqs = { red: [], blue: [] };
  for (const id in m.nodes) if (m.nodes[id].hq) m.hqs[m.nodes[id].hq].push(id);
  m.totalMedals = 0;
  for (const r of m.regions) {
    r.bases = r.ring.filter((id) => !m.nodes[id].hq);
    r.x ??= r.ring.reduce((s, id) => s + m.nodes[id].x, 0) / r.ring.length;
    r.y ??= r.ring.reduce((s, id) => s + m.nodes[id].y, 0) / r.ring.length;
    m.totalMedals += r.medals;
  }
}

export const MAPS = Object.fromEntries(M.map((m) => [m.id, m]));
// Boards drawn in 2D have replaced their 3D ones. Bases, paths and rules are the same, so a game begun on the 3D board
// (saved, in a link or online) carries on here on the 2D one. key = the name's place in assets/names.json.
for (const m of M) { m.key = m.id.replace(/2d$/, ''); if (m.key !== m.id) MAPS[m.key] = m; }
// A map that is no longer in the game had these same bases, paths and rules: games begun on it carry on here.
MAPS.village = MAPS.winter2d;
// Order shown in the map picker: these first, then the rest as listed above.
const FIRST = ['winter', 'stadium', 'fort', 'clouds', 'rocket'];
export const MAP_LIST = [...FIRST.map((id) => MAPS[id]), ...M.filter((m) => !FIRST.includes(m.id) && !m.hidden).map((m) => MAPS[m.id])];
