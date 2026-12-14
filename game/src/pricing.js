// pricing.js — every ordinary encounter offers five priced answers, A to E.
// Each answer is run through the real chain engine before it is shown, so the
// price on screen (foe-X you-Y bank+Z, and what happens to the road) is the
// price the engine will actually charge. No hidden dice.

import { resolveChain, spendFall, GEAR_SPENDS } from './chain.js';

// Foe intent, now -> then. The foe you topple FIRST never acts: its whole
// intent is cancelled. Foes the chain knocks down later get their "now"
// off, but their "then" is cancelled. Foes still standing keep both: now
// happens, then lands next turn unless they fall first. This is why the
// ORDER of the topple is a decision, not just the length of the chain.
export function intentReport(board, fallenIds, firstId) {
  return board.foes.filter((f) => f.alive).map((f) => ({
    foeId: f.id, name: f.name, glyph: f.glyph,
    now: f.now || f.intent || '', then: f.then || '',
    thenEffect: f.thenEffect || null,
    status: f.id === firstId ? 'cancelled'
      : fallenIds.includes(f.id) ? 'now-only' : 'pending',
  }));
}
const shortName = (name) =>
  name.replace(/^(Crag|Scree|Powder|Red|Oil|Bell|Pass|Old|Ash|Shrine|Ice|Feral) /, '');
function pendingText(report) {
  const pend = report.filter((r) => r.status === 'pending');
  if (!pend.length) return 'no intent pending';
  if (pend.length > 1)
    return pend.map((r) => shortName(r.name).toLowerCase()).join('+') + ' pending';
  return shortName(pend[0].name).toLowerCase() + ' ' + pend[0].then + ' pending';
}
function consequenceOf(r, report, extra) {
  const bits = [];
  if (extra) bits.push(extra);
  const road = r.worldChanges.some((w) => w.includes('seals')) ? 'old road seals'
    : r.worldChanges.some((w) => w.includes('bridge')) ? 'ice bridge'
    : r.worldChanges.some((w) => w.includes('gate')) ? 'gate opens' : '';
  const pend = pendingText(report);
  const hasPend = pend !== 'no intent pending';
  if (road && !extra && !(r.wedgeCost && hasPend)) bits.push(road);
  if (r.wedgeCost) bits.push('wedge ' + r.wedgeCost);
  if (hasPend) bits.push(pend);
  return bits.join(' · ');
}
const priceOf = (r) => 'foe-' + r.foeDamage + ' you-' + r.youDamage +
  ' mina-' + r.minaDamage + ' bank+' + r.bank;

// Build the five answers for an encounter against board.foes (3 foes standing
// on chain tiles). A/B/C topple foe 1/2/3 first; D spends FALL to rig a trap;
// E is the plain sword stroke — safe, small, and it banks nothing.
export function priceEncounter(board, bank) {
  const living = board.foes.filter((f) => f.alive);
  const options = [];
  const letters = ['A', 'B', 'C'];
  living.slice(0, 3).forEach((foe, i) => {
    const r = resolveChain(board, { foeId: foe.id });
    const report = intentReport(board, r.fallenIds, foe.id);
    options.push({
      key: letters[i], kind: 'topple', foeId: foe.id, gearSpend: null,
      title: 'TOPPLE ' + shortName(foe.name).toUpperCase(),
      foeName: foe.name, links: r.links, linkCount: r.links.length,
      foeDamage: r.foeDamage, youDamage: r.youDamage, minaDamage: r.minaDamage,
      bank: r.bank, foesDown: r.foesDown, worldChanges: r.worldChanges,
      wedgeCost: r.wedgeCost, gearSpent: r.gearSpent, intents: report,
      price: priceOf(r), consequence: consequenceOf(r, report),
    });
  });
  // Trade-off tags, computed — never "BEST". Longest chain, cheapest road
  // (no wedge, fewest links), and the one that is safest right now.
  const chains = options.slice();
  const longest = chains.slice().sort((a, b) => b.linkCount - a.linkCount)[0];
  const rest = chains.filter((o) => o !== longest);
  const cheapest = rest.slice().sort((a, b) =>
    (a.wedgeCost - b.wedgeCost) || (a.linkCount - b.linkCount))[0];
  for (const o of chains)
    o.tag = o === longest ? 'LONGEST' : o === cheapest ? 'CHEAPEST' : 'SAFEST NOW';
  // D: spend gear to buy the longest chain safely — Sand Pouch grits the
  // backwash away from Mina, at bank-1 and the pouch gone for the run.
  // With no pouch or shield to spend, D rigs a trap for 4 FALL instead.
  const gearIds = board.gearIds || [];
  const spendId = ['sand', 'shield'].find((id) => gearIds.includes(id));
  if (longest && longest.minaDamage > 0 && spendId) {
    const r = resolveChain(board, { foeId: longest.foeId, gearSpend: spendId });
    const report = intentReport(board, r.fallenIds, longest.foeId);
    options.push({
      key: 'D', kind: 'gear-topple', foeId: longest.foeId, gearSpend: spendId,
      tag: 'GEAR PRICE',
      title: 'SPEND ' + GEAR_SPENDS[spendId].name.toUpperCase().replace(' POUCH', '') +
        ': ' + shortName(longest.foeName).toUpperCase(),
      foeName: longest.foeName, links: r.links, linkCount: r.links.length,
      foeDamage: r.foeDamage, youDamage: r.youDamage, minaDamage: r.minaDamage,
      bank: r.bank, foesDown: r.foesDown, worldChanges: r.worldChanges,
      wedgeCost: r.wedgeCost, gearSpent: r.gearSpent, intents: report,
      price: priceOf(r),
      consequence: consequenceOf(r, report, GEAR_SPENDS[spendId].name + ' gone'),
    });
  } else {
    const trap = spendFall(bank, 'trap');
    options.push({
      key: 'D', kind: 'trap', foeId: null, gearSpend: null, tag: 'SET A TRAP',
      title: 'RIG A TILE AS A TRAP',
      foeName: '', links: [], linkCount: 0, foeDamage: 0, youDamage: 0, minaDamage: 0,
      bank: -trap.cost, foesDown: 0, worldChanges: ['the next foe to step near falls alone'],
      wedgeCost: 0, gearSpent: [], intents: intentReport(board, [], null),
      price: 'spend ' + trap.cost + ' FALL' + (trap.ok ? '' : ' (bank too small)'),
      consequence: 'the next foe to step near falls alone · all intents pending',
      affordable: trap.ok,
    });
  }
  const nearest = living[0];
  options.push({
    key: 'E', kind: 'sword', foeId: nearest ? nearest.id : null, gearSpend: null,
    tag: 'NO DOMINO', title: 'SWORD STROKE',
    foeName: nearest ? nearest.name : '', links: [], linkCount: 0,
    foeDamage: nearest ? Math.min(nearest.hp, 4) : 0, youDamage: 2, minaDamage: 0,
    bank: 0, foesDown: 0, worldChanges: [], wedgeCost: 0, gearSpent: [],
    intents: intentReport(board, [], null),
    price: 'foe-' + (nearest ? Math.min(nearest.hp, 4) : 0) + ' you-2 mina-0 bank+0',
    consequence: 'road unchanged · all intents pending',
    affordable: true,
  });
  return options;
}

// The hero headline: the longest chain and its full price in one line —
// including what it costs Mina. Largest text in the frame; the decision
// IS the screenshot, and the price is part of the decision.
export function heroHeadline(options, gateN) {
  const best = longestOption(options);
  if (!best) return 'NO FOE STANDS — THE PASS IS QUIET';
  const road = best.worldChanges.some((w) => w.includes('seals'))
    ? 'OLD ROAD SEALS'
    : best.worldChanges.some((w) => w.includes('gate'))
      ? 'GATE ' + gateN + ' OPENS'
      : best.worldChanges.some((w) => w.includes('bridge'))
        ? 'ICE BRIDGE FORMS'
        : 'THE ROAD REWRITES';
  return shortName(best.foeName).toUpperCase() + ': ' + best.linkCount +
    '-LINK CHAIN foe-' + best.foeDamage + ' mina-' + best.minaDamage +
    ' bank+' + best.bank + ' — ' + road;
}

// The longest priced chain (drawn numbered on the map). Not "best": it is
// the greediest answer, and its backwash price is printed beside it.
export function longestOption(options) {
  return options.filter((o) => o.kind === 'topple')
    .slice().sort((a, b) => (b.linkCount - a.linkCount) || (b.foeDamage - a.foeDamage))[0];
}
