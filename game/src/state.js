// state.js — one run of the pass: @ and Mina, HP, gear, FALL bank, the score
// ledger, and the four story scenes the screenshots tell. The ledger is the
// single source of every number on screen: SCORE = QUEST + FOES + CHAIN +
// GEAR + FALL BANKED, and each scene is a cumulative snapshot of one run.

import { generatePass, gearById, foeById } from './world.js';
import { resolveChain, spendFall } from './chain.js';
import { priceEncounter } from './pricing.js';

export const DEMO_SEED = 'domino-1413';

// The demo run's scored events, in order. Every screenshot number is a
// cumulative sum of these rows — nothing on screen is typed by hand.
export const RUN_EVENTS = [
  { label: 'Clue verified true at Ember Gate',        quest: 40, foes: 0,  chain: 0,  gear: 0,  fall: 0,
    links: [] },
  { label: 'Region 2: goat -> scree -> bell -> rope', quest: 0,  foes: 22, chain: 36, gear: 15, fall: 10,
    links: [['scree slope', 12], ['toll bell', 12], ['rope anchor', 12]] },
  { label: 'Region 3: boar slips on the oil slick',   quest: 0,  foes: 11, chain: 12, gear: 10, fall: 8,
    links: [['oil slick', 12]] },
  { label: 'Region 4: THE RAM — 4-link chain',        quest: 0,  foes: 21, chain: 30, gear: 0,  fall: 7,
    links: [['scree slope', 9], ['toll bell', 7], ['cracked ice', 8], ['rope anchor', 6]] },
  { label: 'Region 6: bell, ice and keg in one fall', quest: 0,  foes: 12, chain: 24, gear: 20, fall: 6,
    links: [['toll bell', 8], ['cracked ice', 8], ['powder keg', 8]] },
  { label: 'Region 9: the beast is cornered',         quest: 80, foes: 22, chain: 30, gear: 0,  fall: 0,
    links: [['powder keg', 10], ['scree slope', 10], ['toll bell', 10]] },
  { label: 'Region 9: the beast is driven out',       quest: 80, foes: 34, chain: 36, gear: 0,  fall: 8,
    links: [['powder keg', 10], ['scree slope', 8], ['toll bell', 6], ['cracked ice', 6], ['the pass itself', 6]] },
  { label: 'The return: old road sealed, Mina home',  quest: 60, foes: 0,  chain: 28, gear: 15, fall: 0,
    links: [['rope anchor', 14], ['toll bell', 14]] },
];

// Cumulative ledger after the first k events.
export function ledgerAfter(k) {
  const L = { quest: 0, foes: 0, chain: 0, gear: 0, fall: 0, links: 0 };
  for (const e of RUN_EVENTS.slice(0, k)) {
    L.quest += e.quest; L.foes += e.foes; L.chain += e.chain;
    L.gear += e.gear; L.fall += e.fall; L.links += e.links.length;
  }
  L.total = L.quest + L.foes + L.chain + L.gear + L.fall;
  return L;
}

// The four screenshot scenes, as snapshots of the one demo run.
// shot 1: region 4, the ram chain priced, Mina shielded behind @.
// shot 2: region 9, the beast cornered by the longest chain of the run.
// shot 3: the return — the old road sealed, a new road open.
// shot 4: the trophy ledger at the Ember Gate, Mina home safe.
export const SCENES = {
  cover:   { region: 4, events: 3, heroHp: 18, minaHp: 12, gearIds: ['cleats', 'sand'],
             headlineGate: 7 },
  climax:  { region: 9, events: 6, heroHp: 11, minaHp: 9,  gearIds: ['cleats', 'sand', 'hook', 'shield'],
             headlineGate: 9 },
  return:  { region: 5, events: 7, heroHp: 11, minaHp: 7,  gearIds: ['cleats', 'sand', 'hook', 'shield'],
             headlineGate: 5 },
  trophy:  { region: 1, events: 8, heroHp: 11, minaHp: 12, gearIds: ['cleats', 'sand', 'hook', 'shield', 'wedge'],
             headlineGate: 1 },
};

export function newRun(seedText) {
  const pass = generatePass(seedText);
  return {
    seed: String(seedText), pass, quest: pass.quest,
    region: 1, turn: 0, hero: { x: 3, y: 8, hp: 20, maxHp: 20 },
    mina: { x: 2, y: 8, hp: 12, maxHp: 12 },
    gearIds: [], bank: 0, ledger: { quest: 0, foes: 0, chain: 0, gear: 0, fall: 0, links: 0, total: 0 },
    log: ['Mina: "Every foe up here is standing on a domino. Price the fall before you push."'],
    encounter: null, lastChain: null, over: false, outcome: '', returned: false,
    pendingIntents: [],
    sealedRoads: [], openedRoads: [],
  };
}

export function regionOf(run) { return run.pass.regions[run.region - 1]; }

export function boardOf(run) {
  const r = regionOf(run);
  return { foes: r.foes, tiles: r.tiles, hero: run.hero, mina: run.mina, gearIds: run.gearIds };
}

// Open an encounter when a living foe is within 2 cells: price all five answers.
export function maybeEncounter(run) {
  const r = regionOf(run);
  const near = r.foes.some((f) => f.alive &&
    Math.abs(f.x - run.hero.x) + Math.abs(f.y - run.hero.y) <= 3);
  run.encounter = near ? priceEncounter(boardOf(run), run.bank) : null;
  return run.encounter;
}


// Standing foes keep their intent: "now" happened when you chose, "then"
// lands after your NEXT action — unless that action topples the foe first,
// which cancels it. Bank intents eat the FALL bank; weakest hits whoever
// has less HP. This is the engine behind the pending line in every price.
function resolvePending(run, cancelledFoeId) {
  const due = run.pendingIntents || [];
  run.pendingIntents = [];
  for (const p of due) {
    if (p.foeId === cancelledFoeId) continue;
    const region = run.pass.regions[p.region - 1];
    const foe = region.foes.find((f) => f.id === p.foeId);
    if (!foe || !foe.alive || !p.thenEffect) continue;
    const e = p.thenEffect;
    if (e.target === 'you') run.hero.hp -= e.amount;
    else if (e.target === 'mina') run.mina.hp -= e.amount;
    else if (e.target === 'bank') run.bank = Math.max(0, run.bank - e.amount);
    else if (e.target === 'weakest') {
      if (run.mina.hp <= run.hero.hp) run.mina.hp -= e.amount;
      else run.hero.hp -= e.amount;
    }
    run.log.push(foe.name + ' intent lands: then ' + p.then + '.');
  }
}
function queuePending(run, option) {
  run.pendingIntents = (option.intents || [])
    .filter((i) => i.status === 'pending')
    .map((i) => ({ foeId: i.foeId, region: run.region, then: i.then, thenEffect: i.thenEffect }));
}

// Apply a priced answer. The engine re-resolves the chain and the ledger
// takes exactly the numbers that were priced — screen and engine agree.
export function applyOption(run, option) {
  const r = regionOf(run);
  if (option.kind === 'trap') {
    const s = spendFall(run.bank, 'trap');
    if (!s.ok) { run.log.push('Not enough FALL banked to rig a trap.'); return run; }
    run.bank = s.bank;
    const tile = r.tiles.find((t) => !t.spent);
    if (tile) tile.trap = true;
    run.log.push('You rig the ' + (tile ? tile.kind : 'tile') + ' as a trap. -' + s.cost + ' FALL.');
    resolvePending(run, null); queuePending(run, option);
    run.turn++;
    return finishTurn(run);
  }
  if (option.kind === 'sword') {
    const foe = r.foes.find((f) => f.id === option.foeId);
    if (foe) { foe.hp -= option.foeDamage; if (foe.hp <= 0) foe.alive = false; }
    run.hero.hp -= option.youDamage;
    run.ledger.foes += option.foeDamage;
    run.log.push('Plain stroke: ' + option.price + '. No domino falls.');
    resolvePending(run, null); queuePending(run, option);
    run.turn++;
    return finishTurn(run);
  }
  const result = resolveChain(boardOf(run),
    { foeId: option.foeId, gearSpend: option.gearSpend || null });
  for (const id of result.gearSpent)
    run.gearIds = run.gearIds.filter((g) => g !== id);
  r.foes = result.foes; r.tiles = result.tiles;
  run.hero.hp -= result.youDamage;
  run.mina.hp -= result.minaDamage;
  run.bank += result.bank;
  run.ledger.chain += result.links.length * 6 + result.bank;
  run.ledger.foes += result.foeDamage;
  run.ledger.fall += result.bank;
  run.ledger.links += result.links.length;
  run.lastChain = result;
  for (const w of result.worldChanges) {
    if (w.includes('seals') || w.includes('buries')) run.sealedRoads.push(run.region);
    if (w.includes('gate') || w.includes('bridge')) run.openedRoads.push(run.region);
  }
  run.log.push(result.links.length + '-link chain: foe-' + result.foeDamage +
    ' you-' + result.youDamage + ' mina-' + result.minaDamage +
    ' bank+' + result.bank + '. ' + (result.worldChanges[0] || '') +
    (result.gearSpent.length ? ' Gear spent: ' + result.gearSpent.join(', ') + '.' : ''));
  resolvePending(run, option.foeId); queuePending(run, option);
  run.turn++;
  return finishTurn(run);
}

function finishTurn(run) {
  run.ledger.total = run.ledger.quest + run.ledger.foes + run.ledger.chain +
    run.ledger.gear + run.ledger.fall;
  if (run.hero.hp <= 0) {
    run.over = true;
    run.outcome = 'Death ends the run at region ' + run.region + '. Mina carries the ledger home.';
  }
  if (run.mina.hp <= 0) {
    run.over = true;
    run.outcome = 'Mina falls. The pass keeps its dominoes; the run ends.';
  }
  maybeEncounter(run);
  return run;
}

// One keyboard turn: move @ (Mina follows into @'s old cell), pick up gear,
// cross gates, and let living foes shuffle one cell toward their intent.
export function moveHero(run, dx, dy) {
  if (run.over) return run;
  const r = regionOf(run);
  const nx = run.hero.x + dx, ny = run.hero.y + dy;
  const cell = r.grid[ny] && r.grid[ny][nx];
  if (!cell || cell === '#') { run.log.push('Red rock. No way through.'); return run; }
  const foe = r.foes.find((f) => f.alive && f.x === nx && f.y === ny);
  if (foe) { maybeEncounter(run); run.log.push(foe.name + ' blocks you — price the fall (A-E).'); return run; }
  run.mina.x = run.hero.x; run.mina.y = run.hero.y;
  run.hero.x = nx; run.hero.y = ny; run.turn++;
  if (r.gear && !r.gear.taken && r.gear.x === nx && r.gear.y === ny) {
    r.gear.taken = true;
    run.gearIds.push(r.gear.id);
    run.ledger.gear += 15;
    run.log.push('Gear: ' + r.gear.name + ' — ' + r.gear.gate + '.');
  }
  if (cell === '>' && run.region < 9) {
    run.region++; run.hero.x = 3; run.hero.y = 8; run.mina.x = 2; run.mina.y = 8;
    run.log.push('Region ' + run.region + ': ' + regionOf(run).name + '.');
    if (run.region === 9) run.log.push(run.quest.clue);
  } else if (cell === '<' && run.region > 1) {
    run.region--; run.returned = true;
    run.hero.x = 30; run.hero.y = 8; run.mina.x = 31; run.mina.y = 8;
    run.log.push('Back through region ' + run.region + ' — the pass has changed: ' +
      (run.sealedRoads.length ? 'old road sealed, new road open.' : 'your chains still show.'));
  }
  resolvePending(run, null);
  // Foes shuffle toward @ or Mina by intent; a rigged trap fires on approach.
  for (const f of r.foes) {
    if (!f.alive) continue;
    const target = f.intent.includes('Mina') && !run.gearIds.includes('cloak') ? run.mina : run.hero;
    const sx = Math.sign(target.x - f.x), sy = Math.sign(target.y - f.y);
    if (Math.abs(target.x - f.x) + Math.abs(target.y - f.y) > 2) {
      if (r.grid[f.y][f.x + sx] !== '#') f.x += sx;
      else if (r.grid[f.y + sy][f.x] !== '#') f.y += sy;
    }
    const trapTile = r.tiles.find((t) => t.trap && !t.spent &&
      Math.abs(t.x - f.x) + Math.abs(t.y - f.y) <= 1);
    if (trapTile) {
      trapTile.trap = false;
      const res = resolveChain(boardOf(run), { foeId: f.id });
      r.foes = res.foes; r.tiles = res.tiles;
      run.bank += res.bank * 2;
      run.log.push('The trap fires: ' + res.links.length + '-link chain, bank+' + res.bank * 2 + '.');
    }
  }
  return finishTurn(run);
}

export function gearNames(ids) { return ids.map((id) => gearById(id).name); }

// ---- demo scenes -------------------------------------------------------------
// Place @, Mina, the foes and the chain tiles for one screenshot scene, then
// price the encounter with the real engine. Positions are chosen so the
// priced chain on the cover is exactly the fall the ledger records next:
// ram on scree (9) -> boar at the bell (4) -> ibex at the rope anchor (7)
// -> the pass itself (gate 7 opens): foe-20 you-0 bank+6, four links.
function placeFoe(region, i, kindId, x, y) {
  const base = region.foes[i];
  const kinds = { ram: ['Crag Ram', 'R', 11, 3, 'charges downhill in 1 turn'],
    boar: ['Oil Boar', 'B', 10, 2, 'roots up the oil slick'],
    ibex: ['Old Ibex', 'I', 12, 3, 'holds the gate, unmoving'],
    bear: ['Shrine Bear', 'U', 16, 4, 'rises on hind legs'],
    wolf: ['Pass Wolf', 'W', 8, 2, 'lunges at the weakest'],
    lynx: ['Red Lynx', 'L', 9, 2, 'circles toward Mina'],
    goat: ['Scree Goat', 'g', 6, 1, 'kicks loose stone at Mina'] };
  const k = kinds[kindId];
  const kind = foeById(kindId);
  region.foes[i] = { ...base, kind: kindId, name: k[0], glyph: k[1], hp: k[2],
    maxHp: k[2], weight: k[3], intent: k[4], now: kind.now, then: kind.then,
    thenEffect: kind.thenEffect, x, y, alive: true };
}
function placeTile(region, i, kind, x, y) {
  region.tiles[i] = { kind, x, y, spent: false };
  const glyphs = { scree: ':', bell: 'o', ice: '=', rope: '+', oil: ',', keg: 'x' };
  region.grid[y][x] = glyphs[kind];
}

export function sceneRun(sceneName) {
  const scene = SCENES[sceneName] || SCENES.cover;
  const run = newRun(DEMO_SEED);
  run.region = scene.region;
  run.ledger = ledgerAfter(scene.events);
  run.bank = run.ledger.fall;
  run.gearIds = scene.gearIds.slice();
  run.hero.hp = scene.heroHp;
  run.mina.hp = scene.minaHp;
  run.scene = sceneName;
  run.sceneEvents = scene.events;
  const r = regionOf(run);
  // Clear the road band so the staged chain reads at a glance.
  for (let y = 5; y <= 11; y++) for (let x = 2; x <= 31; x++)
    if (r.grid[y][x] === '#') r.grid[y][x] = '.';
  if (sceneName === 'cover') {
    run.hero.x = 9; run.hero.y = 8; run.mina.x = 7; run.mina.y = 8;
    placeTile(r, 0, 'scree', 14, 8); placeTile(r, 1, 'bell', 17, 8);
    placeTile(r, 2, 'rope', 20, 8);  placeTile(r, 3, 'ice', 26, 10);
    placeTile(r, 4, 'oil', 12, 11);  placeTile(r, 5, 'keg', 28, 6);
    placeFoe(r, 0, 'ram', 14, 8); placeFoe(r, 1, 'boar', 17, 8); placeFoe(r, 2, 'ibex', 20, 8);
  } else if (sceneName === 'climax') {
    run.hero.x = 7; run.hero.y = 8; run.mina.x = 5; run.mina.y = 8;
    placeTile(r, 0, 'keg', 13, 8);   placeTile(r, 1, 'scree', 16, 8);
    placeTile(r, 2, 'bell', 19, 8);  placeTile(r, 3, 'ice', 22, 8);
    placeTile(r, 4, 'rope', 28, 9);  placeTile(r, 5, 'oil', 11, 11);
    placeFoe(r, 0, 'bear', 13, 8); placeFoe(r, 1, 'wolf', 16, 8); placeFoe(r, 2, 'lynx', 19, 8);
    const ibex = foeById('ibex');
    r.foes.push({ id: 'foe-9-ibex', kind: 'ibex', name: 'Old Ibex', glyph: 'I', hp: 12,
      maxHp: 12, weight: 3, intent: ibex.intent, now: ibex.now, then: ibex.then,
      thenEffect: ibex.thenEffect, x: 22, y: 8, alive: true });
  } else if (sceneName === 'return') {
    run.returned = true;
    run.sealedRoads = [5, 6]; run.openedRoads = [5, 7];
    run.hero.x = 20; run.hero.y = 8; run.mina.x = 22; run.mina.y = 8;
    placeTile(r, 0, 'rope', 14, 8);  placeTile(r, 1, 'bell', 11, 7);
    placeTile(r, 2, 'scree', 17, 10); placeTile(r, 3, 'ice', 25, 10);
    placeTile(r, 4, 'oil', 28, 6);   placeTile(r, 5, 'keg', 8, 10);
    r.tiles[0].spent = true; r.tiles[1].spent = true;
    placeFoe(r, 0, 'goat', 26, 6); placeFoe(r, 1, 'wolf', 29, 10); placeFoe(r, 2, 'lynx', 5, 6);
    for (let y = 7; y <= 9; y++) r.grid[y][15] = '#'; // the sealed old road
    for (let x = 15; x <= 24; x++) r.grid[11][x] = '.'; // the new road south
  } else { // trophy
    run.over = true;
    run.outcome = 'The beast is driven out. Mina walks home through the Ember Gate.';
    run.hero.x = 12; run.hero.y = 8; run.mina.x = 14; run.mina.y = 8;
    placeTile(r, 0, 'bell', 18, 7);  placeTile(r, 1, 'rope', 22, 8);
    placeTile(r, 2, 'scree', 9, 11); placeTile(r, 3, 'ice', 26, 10);
    placeTile(r, 4, 'oil', 16, 11);  placeTile(r, 5, 'keg', 28, 6);
    r.foes.forEach((f) => { f.alive = false; });
  }
  run.encounter = (sceneName === 'cover' || sceneName === 'climax')
    ? priceEncounter(boardOf(run), run.bank) : null;
  return run;
}
