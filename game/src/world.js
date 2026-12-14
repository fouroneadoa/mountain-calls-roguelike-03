// world.js — the seeded pass: nine named regions, twelve foe kinds, ten gear
// pieces, six chain-tile kinds and the seed's one quest. Pure data + generation;
// the domino physics lives in chain.js, the pricing of a choice in pricing.js.

// Deterministic RNG (mulberry32 over a hashed string seed). Same seed, same pass.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rngFrom(seedText) {
  let a = hashSeed(String(seedText));
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

// The nine connected regions of the pass, west gate to summit shrine.
export const REGIONS = [
  { n: 1, name: 'Ember Gate',        note: 'the toll stones still warm' },
  { n: 2, name: 'Scree Stair',       note: 'every step starts a small fall' },
  { n: 3, name: 'Turquoise Ford',    note: 'the river cuts the road in two' },
  { n: 4, name: 'Ram Hollow',        note: 'horns on the red rock' },
  { n: 5, name: 'Bell Terrace',      note: 'one bell, no ringer' },
  { n: 6, name: 'Ice Gallery',       note: 'the floor remembers weight' },
  { n: 7, name: 'Rope Bridge',       note: 'anchors older than the road' },
  { n: 8, name: 'Keg Store',         note: 'powder for the winter road' },
  { n: 9, name: 'Summit Shrine',     note: 'where the quest waits' },
];

// Twelve foe kinds. intent is what the foe is about to do — shown on screen,
// so an ordinary encounter is a priced choice, never a dice roll in the dark.
export const FOES = [
  { id: 'ram',    glyph: 'R', name: 'Crag Ram',      hp: 11, intent: 'charges downhill in 1 turn',  weight: 3,
    now: 'charges downhill', then: '@-3', thenEffect: { target: 'you', amount: 3 } },
  { id: 'goat',   glyph: 'g', name: 'Scree Goat',    hp: 6,  intent: 'kicks loose stone at Mina',   weight: 1,
    now: 'kicks loose stone', then: 'Mina-2', thenEffect: { target: 'mina', amount: 2 } },
  { id: 'marmot', glyph: 'm', name: 'Powder Marmot', hp: 4,  intent: 'gnaws the nearest keg fuse',  weight: 1,
    now: 'gnaws the keg fuse', then: 'Mina-3', thenEffect: { target: 'mina', amount: 3 } },
  { id: 'lynx',   glyph: 'L', name: 'Red Lynx',      hp: 9,  intent: 'circles toward Mina',         weight: 2,
    now: 'circles toward Mina', then: 'Mina-3', thenEffect: { target: 'mina', amount: 3 } },
  { id: 'boar',   glyph: 'B', name: 'Oil Boar',      hp: 10, intent: 'roots up the oil slick',      weight: 2,
    now: 'roots up the oil', then: 'bank-2', thenEffect: { target: 'bank', amount: 2 } },
  { id: 'crow',   glyph: 'c', name: 'Bell Crow',     hp: 5,  intent: 'will ring the toll bell',     weight: 1,
    now: 'hops to the bell', then: 'bank-2', thenEffect: { target: 'bank', amount: 2 } },
  { id: 'wolf',   glyph: 'W', name: 'Pass Wolf',     hp: 8,  intent: 'lunges at the weakest',       weight: 2,
    now: 'lunges low', then: 'weakest-3', thenEffect: { target: 'weakest', amount: 3 } },
  { id: 'ibex',   glyph: 'I', name: 'Old Ibex',      hp: 12, intent: 'holds the gate, unmoving',    weight: 3,
    now: 'holds the gate', then: 'gate shut', thenEffect: { target: 'gate', amount: 0 } },
  { id: 'fox',    glyph: 'f', name: 'Ash Fox',       hp: 6,  intent: 'darts for your pack',         weight: 1,
    now: 'darts for your pack', then: 'bank-2', thenEffect: { target: 'bank', amount: 2 } },
  { id: 'bear',   glyph: 'U', name: 'Shrine Bear',   hp: 16, intent: 'rises on hind legs',          weight: 4,
    now: 'rises on hind legs', then: 'Mina-4', thenEffect: { target: 'mina', amount: 4 } },
  { id: 'snake',  glyph: 's', name: 'Ice Snake',     hp: 5,  intent: 'slides under the ice',        weight: 1,
    now: 'slides under ice', then: '@-2', thenEffect: { target: 'you', amount: 2 } },
  { id: 'mule',   glyph: 'M', name: 'Feral Mule',    hp: 9,  intent: 'backs toward the rope anchor', weight: 2,
    now: 'backs to the anchor', then: '@-2', thenEffect: { target: 'you', amount: 2 } },
];
export const foeById = (id) => FOES.find((f) => f.id === id);

// Ten gear pieces. Each gates a named danger: carry it and a priced option
// changes its price; leave it and the chain can still hurt you.
export const GEAR = [
  { id: 'cleats',  glyph: ']', name: 'Rope Cleats',    gate: 'scree and ice cannot slide you' },
  { id: 'muffler', glyph: '(', name: 'Bell Muffler',   gate: 'the toll bell cannot call foes' },
  { id: 'hook',    glyph: '?', name: 'Anchor Hook',    gate: 'rope anchors fall your way' },
  { id: 'sand',    glyph: '%', name: 'Sand Pouch',     gate: 'oil slicks stop spreading' },
  { id: 'shield',  glyph: ')', name: 'Mina\'s Shield', gate: 'Mina takes half chain damage' },
  { id: 'flint',   glyph: '*', name: 'Dry Flint',      gate: 'light a keg from 3 cells' },
  { id: 'boots',   glyph: '{', name: 'River Boots',    gate: 'the ford costs no turns' },
  { id: 'cloak',   glyph: '~', name: 'Ash Cloak',      gate: 'foes target @, never Mina' },
  { id: 'wedge',   glyph: '^', name: 'Gate Wedge',     gate: 'a sealed road reopens once' },
  { id: 'lantern', glyph: '!', name: 'Summit Lantern', gate: 'the clue glows true at night' },
];
export const gearById = (id) => GEAR.find((g) => g.id === id);

// The six chain tiles — the dominoes. A foe falling on one fires it; the fire
// travels to neighbouring foes and tiles, numbered 1, 2, 3, 4 on the map.
export const CHAIN_TILES = [
  { id: 'scree', glyph: ':', name: 'Scree Slope',   fires: 'slides the fallen foe 2 cells downhill' },
  { id: 'bell',  glyph: 'o', name: 'Toll Bell',     fires: 'rings: foes flee, the next gate hears it' },
  { id: 'ice',   glyph: '=', name: 'Cracked Ice',   fires: 'breaks into a bridge, or a hole' },
  { id: 'rope',  glyph: '+', name: 'Rope Anchor',   fires: 'snaps: opens a gate, seals a road' },
  { id: 'oil',   glyph: ',', name: 'Oil Slick',     fires: 'spreads the fall to the next foe' },
  { id: 'keg',   glyph: 'x', name: 'Powder Keg',    fires: 'bursts: every neighbour falls' },
];
export const tileById = (id) => CHAIN_TILES.find((t) => t.id === id);

// Three quest types; the seed picks exactly one. The clue is always true and
// always names the region where the quest waits (region 9 in the demo seed).
export const QUESTS = [
  { id: 'beast',  name: 'Drive out the beast', target: 'the Shrine Bear of region 9',
    clue: 'Clue (true): fresh claw marks climb past the Keg Store — the beast dens at the Summit Shrine, region 9.' },
  { id: 'relic',  name: 'Recover the relic',   target: 'the Sun Relic of region 9',
    clue: 'Clue (true): the toll ledger lists one unclaimed shrine offering — the Sun Relic waits in region 9.' },
  { id: 'curse',  name: 'Break the curse',     target: 'the bell curse of region 9',
    clue: 'Clue (true): every bell on the pass rings flat except one — the curse is tied at the Summit Shrine, region 9.' },
];
export function questForSeed(seedText) {
  return QUESTS[hashSeed('quest:' + seedText) % QUESTS.length];
}

// ---- region generation -------------------------------------------------------
// A region is a 34x16 ASCII board. Walls are red rock '#', the road '.', the
// turquoise river '~' cuts some regions, chain tiles carry their glyphs, the
// gate to the next region is '>' and the way back is '<'. Three foes stand on
// or beside chain tiles: every ordinary encounter is a domino waiting to fall.
export const BOARD_W = 34;
export const BOARD_H = 16;

export function generateRegion(seedText, regionN) {
  const rng = rngFrom(seedText + ':region:' + regionN);
  const grid = [];
  for (let y = 0; y < BOARD_H; y++) {
    const row = [];
    for (let x = 0; x < BOARD_W; x++) {
      const edge = x === 0 || y === 0 || x === BOARD_W - 1 || y === BOARD_H - 1;
      row.push(edge ? '#' : (rng() < 0.07 ? '#' : '.'));
    }
    grid.push(row);
  }
  // The road: a winding clear path from the west gate to the east gate.
  let ry = 8;
  for (let x = 1; x < BOARD_W - 1; x++) {
    grid[ry][x] = '.';
    if (rng() < 0.35) ry = Math.max(2, Math.min(BOARD_H - 3, ry + (rng() < 0.5 ? -1 : 1)));
    grid[ry][x] = '.';
  }
  // The turquoise river cuts regions 3, 6 and 9 diagonally.
  if (regionN % 3 === 0) {
    for (let y = 1; y < BOARD_H - 1; y++) {
      const x = 8 + Math.floor(y * 1.1);
      if (x < BOARD_W - 2 && grid[y][x] === '.') grid[y][x] = '~';
    }
  }
  grid[8][1] = '<';
  grid[8][BOARD_W - 2] = '>';
  // Six chain tiles scattered near the road, kinds rotating by region so every
  // region teaches a different first domino.
  const tiles = [];
  const kinds = CHAIN_TILES.map((t) => t.id);
  let guard = 0;
  while (tiles.length < 6 && guard++ < 400) {
    const x = randInt(rng, 4, BOARD_W - 5);
    const y = randInt(rng, 2, BOARD_H - 3);
    if (grid[y][x] !== '.') continue;
    if (tiles.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 4)) continue;
    const kind = kinds[(regionN + tiles.length) % kinds.length];
    tiles.push({ kind, x, y, spent: false });
    grid[y][x] = tileById(kind).glyph;
  }
  // Three foes, each standing on or beside a chain tile.
  const foes = [];
  const pool = FOES.filter((f) => regionN < 9 || f.id !== 'bear');
  for (let i = 0; i < 3; i++) {
    const tile = tiles[i * 2 % tiles.length];
    const kind = pool[(hashSeed(seedText + regionN + ':' + i) + i * 3) % pool.length];
    foes.push({
      id: 'foe-' + regionN + '-' + i, kind: kind.id, name: kind.name, glyph: kind.glyph,
      hp: kind.hp, maxHp: kind.hp, intent: kind.intent, now: kind.now, then: kind.then,
      thenEffect: kind.thenEffect, weight: kind.weight,
      x: tile.x, y: tile.y, alive: true,
    });
  }
  if (regionN === 9) {
    const bear = foeById('bear');
    foes[2] = { id: 'foe-9-bear', kind: 'bear', name: bear.name, glyph: bear.glyph,
      hp: bear.hp, maxHp: bear.hp, intent: bear.intent, now: bear.now, then: bear.then,
      thenEffect: bear.thenEffect, weight: bear.weight,
      x: tiles[4].x, y: tiles[4].y, alive: true };
  }
  // One gear piece per region, on the road's shoulder.
  const gearKind = GEAR[(regionN - 1) % GEAR.length];
  let gx = 6 + regionN * 2, gy = 3 + (regionN % 5);
  while (grid[gy][gx] !== '.') { gx++; if (gx > BOARD_W - 4) { gx = 5; gy++; } }
  const gear = { id: gearKind.id, name: gearKind.name, glyph: gearKind.glyph, gate: gearKind.gate, x: gx, y: gy, taken: false };
  grid[gy][gx] = gearKind.glyph;
  return { n: regionN, name: REGIONS[regionN - 1].name, note: REGIONS[regionN - 1].note,
           grid, tiles, foes, gear, gateOpen: regionN === 1, roadSealed: false };
}

export function generatePass(seedText) {
  const regions = [];
  for (let n = 1; n <= 9; n++) regions.push(generateRegion(seedText, n));
  return { seed: String(seedText), quest: questForSeed(seedText), regions };
}
