// chain.js — the domino engine. One rule: a foe that falls on a chain tile
// fires that tile; the fire travels to neighbouring foes and tiles, numbered
// 1, 2, 3, 4 as it goes, and the last link rewrites the road itself.
// resolveChain is pure: it takes a board snapshot and a first fall, and returns
// every link with its numbers, so pricing.js can price a choice before it is
// made and the tests can assert the arithmetic link by link.

import { tileById } from './world.js';

// What each tile kind does when it fires. foe: damage to foes caught by it.
// reach: how far the fire jumps to the next foe/tile. bank: FALL points the
// fall banks. world: the road consequence the link leaves behind.
export const TILE_EFFECTS = {
  scree: { foe: 6,  reach: 3, bank: 1, world: 'scree buries old road',   verb: 'slides' },
  bell:  { foe: 2,  reach: 4, bank: 2, world: 'bell wakes next gate', verb: 'rings' },
  ice:   { foe: 5,  reach: 3, bank: 1, world: 'ice bridges river', verb: 'cracks' },
  rope:  { foe: 4,  reach: 4, bank: 2, world: 'anchor opens gate',    verb: 'snaps' },
  oil:   { foe: 3,  reach: 3, bank: 1, world: 'oil carries fall onward',  verb: 'spreads' },
  keg:   { foe: 9,  reach: 3, bank: 0, world: 'burst seals old road', verb: 'bursts' },
};

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Gear you can SPEND inside a priced answer — consumed, gone for the run.
// Sand grits the road so the backwash never reaches Mina (and dampens the
// fall: bank-1); Mina's Shield cracks taking the whole backwash; Rope
// Cleats anchor the first fall so the chain stops dead after one link.
export const GEAR_SPENDS = {
  sand:   { name: 'Sand Pouch',   minaSafe: true,  bankDelta: -1,
            note: 'Sand Pouch spent: grit stops the backwash, Mina safe' },
  shield: { name: "Mina's Shield", minaSafe: true, bankDelta: 0,
            note: "Mina's Shield spent: it cracks, Mina safe" },
  cleats: { name: 'Rope Cleats',  anchor: true,    bankDelta: 0,
            note: 'Rope Cleats spent: first fall anchored, chain stops' },
};

// Gear that changes a tile's price. Returns the modifier for one firing.
export function gearModifier(tileKind, gearIds) {
  const has = (id) => gearIds.includes(id);
  if (tileKind === 'bell' && has('muffler')) return { foe: 0, bank: 1, note: 'Bell Muffler: no foes called' };
  if (tileKind === 'oil' && has('sand')) return { foe: -1, bank: 1, note: 'Sand Pouch: the slick stops' };
  if (tileKind === 'rope' && has('hook')) return { foe: 2, bank: 1, note: 'Anchor Hook: falls your way' };
  if (tileKind === 'keg' && has('flint')) return { foe: 3, bank: 0, note: 'Dry Flint: lit from afar' };
  if (tileKind === 'ice' && has('cleats')) return { foe: 1, bank: 1, note: 'Rope Cleats: you keep footing' };
  if (tileKind === 'scree' && has('cleats')) return { foe: 1, bank: 1, note: 'Rope Cleats: you keep footing' };
  return { foe: 0, bank: 0, note: '' };
}

// Resolve one domino chain.
// board: { foes: [{id,name,x,y,hp,alive}], tiles: [{kind,x,y,spent}],
//          hero: {x,y}, mina: {x,y,hp}, gearIds: [..], shieldMina: bool }
// firstFall: { foeId } — the foe you topple first, onto the tile it stands on
// (or the nearest tile within 1 cell). Returns links + totals + world changes.
export function resolveChain(board, firstFall) {
  const foes = board.foes.map((f) => ({ ...f }));
  const tiles = board.tiles.map((t) => ({ ...t }));
  const gearIds = board.gearIds || [];
  const spendId = firstFall.gearSpend && gearIds.includes(firstFall.gearSpend)
    ? firstFall.gearSpend : null;
  const spend = spendId ? GEAR_SPENDS[spendId] : null;
  const links = [];
  const worldChanges = [];
  let foeDamage = 0, youDamage = 0, minaDamage = 0, bank = 0, foesDown = 0;

  const start = foes.find((f) => f.id === firstFall.foeId && f.alive);
  if (!start) return { links, foeDamage, youDamage, minaDamage, bank, foesDown, worldChanges,
    foes, tiles, fallenIds: [], gearSpent: [], wedgeCost: 0 };

  // The queue holds (foe, tile) falls in firing order; each tile fires once,
  // each foe falls once, so every chain terminates and numbers stay honest.
  const queue = [{ foe: start, from: null }];
  const fallen = new Set();
  const fallenIds = [];
  let spendBankLeft = spend && spend.bankDelta ? spend.bankDelta : 0;
  const fired = new Set();

  while (queue.length > 0 && links.length < 8) {
    const { foe, from } = queue.shift();
    if (fallen.has(foe.id) || !foe.alive) continue;
    fallen.add(foe.id); fallenIds.push(foe.id);
    // The tile this foe lands on: the one under it, else the nearest unspent.
    let tile = tiles.find((t) => !t.spent && t.x === foe.x && t.y === foe.y);
    if (!tile) {
      tile = tiles.filter((t) => !t.spent && dist(t, foe) <= 1)
        .sort((a, b) => dist(a, foe) - dist(b, foe))[0];
    }
    const n = links.length + 1;
    if (!tile) {
      // A plain fall: the foe is down, the domino stops. Still a priced link.
      const dmg = Math.min(foe.hp, 4);
      foe.hp -= dmg; foeDamage += dmg;
      if (foe.hp <= 0) { foe.alive = false; foesDown++; }
      links.push({ n, kind: 'fall', tileName: 'bare rock', foeName: foe.name,
        x: foe.x, y: foe.y, foeDamage: dmg, youDamage: 0, minaDamage: 0, bank: 0,
        label: foe.name + ' falls on bare rock', world: '' });
      continue;
    }
    tile.spent = true;
    fired.add(tile.kind + '@' + tile.x + ',' + tile.y);
    const fx = TILE_EFFECTS[tile.kind];
    const mod = gearModifier(tile.kind, gearIds);
    // The fallen foe takes the tile's damage, scaled by its own weight: a
    // heavy foe falls harder and banks more FALL.
    const dmg = Math.min(foe.hp, fx.foe + mod.foe + (foe.weight || 1));
    foe.hp -= dmg; foeDamage += dmg;
    if (foe.hp <= 0) { foe.alive = false; foesDown++; }
    let linkBank = fx.bank + mod.bank + (foe.alive ? 0 : 1);
    if (spendBankLeft < 0 && linkBank > 0) {
      const take = Math.min(linkBank, -spendBankLeft);
      linkBank -= take; spendBankLeft += take;
    }
    bank += linkBank;
    // Backwash: standing beside a firing tile hurts. @ can shield Mina by
    // standing between her and the tile — the cover the cover shot shows.
    let linkYou = 0, linkMina = 0;
    const heroNear = board.hero && dist(board.hero, tile) <= 1;
    const minaNear = board.mina && dist(board.mina, tile) <= 2;
    if (heroNear && !gearIds.includes('cleats')) linkYou = tile.kind === 'keg' ? 3 : 1;
    // Long backwash: the FIRST domino is the violent one. A scree slope
    // slides back down the old road toward Mina (west, up to 8 cells); a
    // keg bursts both ways just as far. That is the price of the longest
    // chain — B/C start on bell/rope and never send it. @ shields Mina
    // only standing right beside her, between her and the tile; the shield
    // gear halves it; spending the Sand Pouch (or the shield) cancels it.
    let longMina = 0;
    if (n === 1 && board.mina && (tile.kind === 'scree' || tile.kind === 'keg')) {
      const reach = dist(board.mina, tile) <= 8 &&
        (tile.kind === 'keg' || board.mina.x < tile.x);
      if (reach) longMina = tile.kind === 'keg' ? 4 : 3;
    }
    if (minaNear || longMina > 0) {
      const shielded = board.hero && dist(board.hero, board.mina) <= 1 &&
        dist(board.hero, tile) < dist(board.mina, tile);
      const nearMina = minaNear ? (tile.kind === 'keg' ? 4 : 2) : 0;
      linkMina = shielded ? 0 : Math.max(nearMina, longMina);
      if (gearIds.includes('shield') && spendId !== 'shield')
        linkMina = Math.floor(linkMina / 2);
      if (gearIds.includes('cloak')) linkMina = 0;
      if (spend && spend.minaSafe) linkMina = 0;
    }
    youDamage += linkYou; minaDamage += linkMina;
    if (fx.world && !worldChanges.includes(fx.world)) worldChanges.push(fx.world);
    links.push({ n, kind: tile.kind, tileName: tileById(tile.kind).name, foeName: foe.name,
      x: tile.x, y: tile.y, fromX: from ? from.x : foe.x, fromY: from ? from.y : foe.y,
      foeDamage: dmg, youDamage: linkYou, minaDamage: linkMina, bank: linkBank,
      label: foe.name + ' ' + fx.verb + ' the ' + tileById(tile.kind).name.toLowerCase(),
      world: fx.world,
      note: [mod.note, n === 1 && spend ? spend.note : '',
             linkMina > 0 ? 'backwash reaches Mina-' + linkMina : '']
        .filter(Boolean).join(' · ') });
    // The fire jumps in the direction of the fall: every living foe within
    // reach and ahead of the tile falls next, nearest first. Toppling the
    // middle foe therefore buys a shorter, cheaper chain than toppling the
    // first — that difference is the tactical choice. A keg ignores direction.
    const dirX = firstFall.dirX ?? (board.hero && start.x < board.hero.x ? -1 : 1);
    const next = foes.filter((f) => f.alive && !fallen.has(f.id) && dist(f, tile) <= fx.reach &&
        (tile.kind === 'keg' || (f.x - tile.x) * dirX >= 0))
      .sort((a, b) => dist(a, tile) - dist(b, tile));
    if (spend && spend.anchor && n === 1) queue.length = 0;
    else for (const f of next) queue.push({ foe: f, from: tile });
    if (tile.kind === 'keg') {
      for (const t of tiles.filter((t) => !t.spent && dist(t, tile) <= 2)) {
        const carrier = foes.find((f) => f.alive && !fallen.has(f.id));
        if (carrier) { carrier.x = t.x; carrier.y = t.y; queue.push({ foe: carrier, from: tile }); }
      }
    }
  }
  // The last link is the road itself: when a chain changes the pass, that
  // change is numbered on the map like any other domino — gate, seal, bridge.
  if (links.length >= 1 && worldChanges.length > 0 && links.length < 8) {
    const road = worldChanges[worldChanges.length - 1];
    const last = links[links.length - 1];
    bank += 1;
    links.push({ n: links.length + 1, kind: 'road', tileName: 'the pass itself',
      foeName: '', x: Math.min(32, last.x + 3), y: last.y, fromX: last.x, fromY: last.y,
      foeDamage: 0, youDamage: 0, minaDamage: 0, bank: 1,
      label: road, world: road, note: '' });
  }
  // A buried or sealed old road is not free: on the return it costs a
  // 5-FALL wedge to reopen. Priced here so every answer shows it up front.
  const wedgeCost = worldChanges.some((w) => w.includes('seals') || w.includes('buries')) ? 5 : 0;
  return { links, foeDamage, youDamage, minaDamage, bank, foesDown, worldChanges,
    foes, tiles, fallenIds, gearSpent: spendId ? [spendId] : [], wedgeCost };
}

// Spend FALL bank: turn one unspent chain tile into a trap (it fires on the
// next foe to step near, at double bank), or rescue Mina. Pure bookkeeping so
// the ledger on screen always matches the engine.
export function spendFall(bank, action) {
  const costs = { trap: 4, rescue: 6, wedge: 5 };
  const cost = costs[action] ?? 0;
  if (bank < cost) return { ok: false, bank, cost, note: 'not enough FALL banked' };
  return { ok: true, bank: bank - cost, cost,
    note: action === 'trap' ? 'tile rigged as a trap' :
          action === 'rescue' ? 'Mina pulled clear of the chain' : 'sealed road wedged open' };
}
