// pricing.js — every ordinary encounter offers five priced answers, A to E.
// Each answer is run through the real chain engine before it is shown, so the
// price on screen (foe-X you-Y bank+Z, and what happens to the road) is the
// price the engine will actually charge. No hidden dice.

import { resolveChain, spendFall } from './chain.js';

// Build the five answers for an encounter against board.foes (3 foes standing
// on chain tiles). A/B/C topple foe 1/2/3 first; D spends FALL to rig a trap;
// E is the plain sword stroke — safe, small, and it banks nothing.
export function priceEncounter(board, bank) {
  const living = board.foes.filter((f) => f.alive);
  const options = [];
  const letters = ['A', 'B', 'C'];
  living.slice(0, 3).forEach((foe, i) => {
    const r = resolveChain(board, { foeId: foe.id });
    options.push({
      key: letters[i], kind: 'topple', foeId: foe.id,
      title: 'TOPPLE THE ' + foe.name.replace(/^(Crag|Scree|Powder|Red|Oil|Bell|Pass|Old|Ash|Shrine|Ice|Feral) /, '').toUpperCase(),
      foeName: foe.name, links: r.links, linkCount: r.links.length,
      foeDamage: r.foeDamage, youDamage: r.youDamage, minaDamage: r.minaDamage,
      bank: r.bank, foesDown: r.foesDown, worldChanges: r.worldChanges,
      price: 'foe-' + r.foeDamage + ' you-' + r.youDamage + ' bank+' + r.bank,
      consequence: r.worldChanges[0] || 'the road is unchanged',
    });
  });
  const trap = spendFall(bank, 'trap');
  options.push({
    key: 'D', kind: 'trap', foeId: null, title: 'RIG A TILE AS A TRAP',
    foeName: '', links: [], linkCount: 0, foeDamage: 0, youDamage: 0, minaDamage: 0,
    bank: -trap.cost, foesDown: 0, worldChanges: ['the next foe to step near falls alone'],
    price: 'spend ' + trap.cost + ' FALL' + (trap.ok ? '' : ' (bank too small)'),
    consequence: 'the next foe to step near falls alone', affordable: trap.ok,
  });
  const nearest = living[0];
  options.push({
    key: 'E', kind: 'sword', foeId: nearest ? nearest.id : null, title: 'SWORD STROKE',
    foeName: nearest ? nearest.name : '', links: [], linkCount: 0,
    foeDamage: nearest ? Math.min(nearest.hp, 4) : 0, youDamage: 2, minaDamage: 0,
    bank: 0, foesDown: 0, worldChanges: [],
    price: 'foe-' + (nearest ? Math.min(nearest.hp, 4) : 0) + ' you-2 bank+0',
    consequence: 'no domino falls; the road stays as it is', affordable: true,
  });
  return options;
}

// The hero headline for the encounter: the longest chain, priced in one line.
// This is the largest text in the frame — the decision IS the screenshot.
export function heroHeadline(options, gateN) {
  const chains = options.filter((o) => o.kind === 'topple');
  const best = chains.slice().sort((a, b) =>
    (b.linkCount - a.linkCount) || (b.foeDamage - a.foeDamage))[0];
  if (!best) return 'NO FOE STANDS — THE PASS IS QUIET';
  const gate = best.worldChanges.some((w) => w.includes('gate'))
    ? 'GATE ' + gateN + ' OPENS'
    : best.worldChanges.some((w) => w.includes('seals'))
      ? 'OLD ROAD SEALS'
      : best.worldChanges.some((w) => w.includes('bridge'))
        ? 'ICE BRIDGE FORMS'
        : 'THE ROAD REWRITES';
  return best.title + ' — ' + best.linkCount + '-LINK CHAIN: ' + best.price + ', ' + gate;
}

// Rank the answers the way a careful player would: foes down first, then
// damage dealt, then bank, minus what it costs you and Mina. Shown as a
// small "best price" marker — the choice stays the player's.
export function bestOption(options) {
  return options.filter((o) => o.affordable !== false)
    .slice().sort((a, b) => scoreOption(b) - scoreOption(a))[0];
}
export function scoreOption(o) {
  return o.foesDown * 10 + o.foeDamage + o.bank * 2 - o.youDamage * 3 - o.minaDamage * 4;
}
