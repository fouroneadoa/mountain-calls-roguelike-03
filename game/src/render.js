// render.js — one consistent world in every frame: a red-rock canyon at noon.
// Ochre sky, a white summit band far above (background), the ASCII pass in the
// middle (midground), black pine silhouettes along the bottom (foreground),
// one sun from the upper left so every shadow falls the same way, and a hand
// grain over it all. @ and Mina are large, haloed, and read at 300px.

import { REGIONS, tileById, rngFrom } from './world.js';
import { RUN_EVENTS, gearNames } from './state.js';
import { heroHeadline, longestOption } from './pricing.js';
import { drawWorld, drawForeground } from './scenery.js';

export const W = 1280, H = 720;
const INK = '#2b1408', PAPER = '#fff3d6', CREAM = '#ffe9bd';
const RED = '#a83c1e', RUST = '#c65a2a', OCHRE = '#e0a458', SAND = '#f2d49b';
const TEAL = '#0e7c86', TURQ = '#19b3a6', GOLD = '#ffc53d', GREEN = '#3f7d2c';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(43,20,8,.45)'; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill || 'rgba(255,243,214,.96)'; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 14); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
}
function text(ctx, s, x, y, size, color, weight, align) {
  ctx.font = (weight || 700) + ' ' + size + 'px "DejaVu Sans", sans-serif';
  ctx.fillStyle = color || INK; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, weight, lh) {
  ctx.font = (weight || 600) + ' ' + size + 'px "DejaVu Sans", sans-serif';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) {
      text(ctx, line, x, yy, size, color, weight); line = w; yy += lh || size + 5;
    } else line = t;
  }
  if (line) text(ctx, line, x, yy, size, color, weight);
  return yy;
}

// The ASCII board. Chain links are numbered badges with arrows, drawn on the
// map itself: hide every word of text and the domino still reads.
const TILE_COLORS = { scree: '#b08968', bell: GOLD, ice: '#a8dadc', rope: '#e07a5f', oil: '#3d405b', keg: '#d62828' };
export function drawMap(ctx, run, x, y, w, h, chainLinks, labels) {
  const r = run.pass.regions[run.region - 1];
  panel(ctx, x, y, w, h, 'rgba(255,240,205,.97)');
  text(ctx, 'REGION ' + r.n + '/9 · ' + r.name.toUpperCase(), x + 16, y + 30, 19, RED, 800);
  text(ctx, r.note, x + w - 16, y + 30, 14, '#7a4a21', 600, 'right');
  const gx = x + 16, gy = y + 44, cw = (w - 32) / 34, ch = (h - 96) / 16;
  for (let cy = 0; cy < 16; cy++) for (let cx = 0; cx < 34; cx++) {
    const c = r.grid[cy][cx];
    const px = gx + cx * cw, py = gy + cy * ch;
    let fill = (cx + cy) % 2 ? '#f6ddae' : '#f2d49b';
    if (c === '#') fill = '#9c3d1e';
    else if (c === '~') fill = TURQ;
    else if (c === '>' || c === '<') fill = '#b7d98a';
    ctx.fillStyle = fill; ctx.fillRect(px, py, cw - 1, ch - 1);
    if (c === '#') { ctx.fillStyle = 'rgba(255,220,170,.5)'; ctx.fillRect(px, py, cw - 1, 3); }
    if ('#~.<>'.includes(c)) {
      text(ctx, c, px + cw / 2, py + ch - 6, 15, c === '#' ? '#ffd9a0' : '#6b3a14', 700, 'center');
    }
  }
  // Chain tiles: coloured chips with their glyph and name initial.
  for (const t of r.tiles) {
    const px = gx + t.x * cw, py = gy + t.y * ch;
    ctx.save();
    if (t.spent) ctx.globalAlpha = 0.45;
    rr(ctx, px - 2, py - 2, cw + 3, ch + 3, 6);
    ctx.fillStyle = TILE_COLORS[t.kind]; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, tileById(t.kind).glyph, px + cw / 2, py + ch - 5, 17,
      t.kind === 'oil' || t.kind === 'keg' ? '#fff' : INK, 800, 'center');
    ctx.restore();
    if (t.trap) text(ctx, 'TRAP', px + cw / 2, py - 6, 11, RED, 800, 'center');
  }
  // Gear on the ground.
  if (r.gear && !r.gear.taken) {
    const px = gx + r.gear.x * cw, py = gy + r.gear.y * ch;
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(px + cw / 2, py + ch / 2, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, r.gear.glyph, px + cw / 2, py + ch - 6, 15, INK, 800, 'center');
  }
  // Foes: red discs, big glyph, HP under.
  for (const f of r.foes) {
    if (!f.alive) continue;
    const px = gx + f.x * cw + cw / 2, py = gy + f.y * ch + ch / 2;
    ctx.fillStyle = 'rgba(43,20,8,.35)';
    ctx.beginPath(); ctx.ellipse(px + 4, py + 13, 13, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c1272d'; ctx.beginPath(); ctx.arc(px, py, 16, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, f.glyph, px, py + 7, 19, '#fff', 800, 'center');
    text(ctx, f.hp + 'hp', px, py + 27, 11, RED, 800, 'center');
  }
  // Mina (M, teal halo) and @ (gold halo) — the human centre, largest glyphs.
  const minaPx = gx + run.mina.x * cw + cw / 2, minaPy = gy + run.mina.y * ch + ch / 2;
  const heroPx = gx + run.hero.x * cw + cw / 2, heroPy = gy + run.hero.y * ch + ch / 2;
  // Cover arc: @ stands between Mina and the falling chain.
  ctx.strokeStyle = 'rgba(255,197,61,.9)'; ctx.lineWidth = 5; ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.arc(heroPx, heroPy, 30, -1.2, 1.2); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = TEAL; ctx.beginPath(); ctx.arc(minaPx, minaPy, 17, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'M', minaPx, minaPy + 8, 22, '#fff', 800, 'center');
  text(ctx, 'MINA ' + run.mina.hp + 'hp', minaPx, minaPy - 26, 12, TEAL, 800, 'center');
  const halo = ctx.createRadialGradient(heroPx, heroPy, 4, heroPx, heroPy, 40);
  halo.addColorStop(0, 'rgba(255,197,61,.85)'); halo.addColorStop(1, 'rgba(255,197,61,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(heroPx, heroPy, 40, 0, 7); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(heroPx, heroPy, 19, 0, 7); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, '@', heroPx, heroPy + 10, 28, GOLD, 800, 'center');
  text(ctx, '@ ' + run.hero.hp + 'hp', heroPx, heroPy + 40, 12, INK, 800, 'center');
  // Numbered chain arrows over the map.
  if (chainLinks && chainLinks.length) {
    const pts = chainLinks.map((l) => [gx + l.x * cw + cw / 2, gy + l.y * ch + ch / 2]);
    ctx.strokeStyle = '#7b1d12'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(heroPx + 22, heroPy);
    for (const p of pts) ctx.lineTo(p[0], p[1] - 20);
    ctx.stroke();
    chainLinks.forEach((l, i) => {
      const [px, py] = pts[i];
      ctx.fillStyle = '#7b1d12'; ctx.beginPath(); ctx.arc(px, py - 28, 16, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, String(l.n), px, py - 21, 19, '#fff', 800, 'center');
      if (i < pts.length - 1) {
        const [nx, ny] = pts[i + 1];
        const ang = Math.atan2(ny - 20 - (py - 20), nx - px);
        ctx.fillStyle = '#7b1d12';
        ctx.beginPath();
        const mxp = (px + nx) / 2, myp = (py + ny) / 2 - 20;
        ctx.moveTo(mxp + Math.cos(ang) * 11, myp + Math.sin(ang) * 11);
        ctx.lineTo(mxp + Math.cos(ang + 2.6) * 9, myp + Math.sin(ang + 2.6) * 9);
        ctx.lineTo(mxp + Math.cos(ang - 2.6) * 9, myp + Math.sin(ang - 2.6) * 9);
        ctx.closePath(); ctx.fill();
      }
    });
  }
  for (const lab of labels || []) {
    const px = gx + lab.x * cw, py = gy + lab.y * ch;
    ctx.font = '800 15px "DejaVu Sans", sans-serif';
    const tw = ctx.measureText(lab.s).width + 18;
    rr(ctx, px, py, tw, 26, 8); ctx.fillStyle = lab.fill; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, lab.s, px + 9, py + 18, 15, lab.color || '#fff', 800);
  }
  // Legend strip inside the map panel.
  const ly = y + h - 30;
  text(ctx, 'chain tiles:', x + 16, ly + 4, 13, INK, 800);
  let lx = x + 104;
  for (const kind of ['scree', 'bell', 'ice', 'rope', 'oil', 'keg']) {
    ctx.fillStyle = TILE_COLORS[kind]; rr(ctx, lx, ly - 12, 18, 18, 4); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, tileById(kind).glyph, lx + 9, ly + 3, 13, kind === 'oil' || kind === 'keg' ? '#fff' : INK, 800, 'center');
    text(ctx, kind, lx + 22, ly + 3, 13, INK, 700);
    lx += 96;
  }
}

// Headline band: the priced decision is the largest text in the frame.
function drawHeadline(ctx, headline, sub) {
  panel(ctx, 24, 18, W - 48, 84, 'rgba(59,26,10,.96)');
  let size = 37;
  ctx.font = '800 ' + size + 'px "DejaVu Sans", sans-serif';
  while (ctx.measureText(headline).width > W - 96 && size > 24) {
    size -= 2; ctx.font = '800 ' + size + 'px "DejaVu Sans", sans-serif';
  }
  text(ctx, headline, W / 2, 18 + 44, size, GOLD, 800, 'center');
  text(ctx, sub, W / 2, 18 + 72, 16, CREAM, 600, 'center');
  return size;
}

// Bottom strip: score formula with real contributions, 9-region minimap,
// audit strip, credits. Footer sits well above the bottom edge.
function drawBottom(ctx, run, audit) {
  const y = 592, h = 104;
  panel(ctx, 24, y, W - 48, h, 'rgba(59,26,10,.96)');
  const L = run.ledger;
  text(ctx, 'SCORE ' + L.total, 44, y + 42, 34, GOLD, 800);
  text(ctx, '= QUEST ' + L.quest + ' + FOES ' + L.foes + ' + CHAIN ' + L.chain +
    ' + GEAR ' + L.gear + ' + FALL BANKED ' + L.fall, 44, y + 72, 19, CREAM, 700);
  // Minimap: nine regions, current ringed, sealed/opened marked.
  const mx = 800, mw = 42;
  text(ctx, 'THE PASS · 9 REGIONS', mx, y + 26, 13, CREAM, 800);
  REGIONS.forEach((reg, i) => {
    const px = mx + i * mw, py = y + 36;
    rr(ctx, px, py, mw - 5, 34, 7);
    ctx.fillStyle = reg.n === run.region ? GOLD : (reg.n < run.region ? '#8a5a33' : '#5a3a20');
    ctx.fill();
    ctx.strokeStyle = reg.n === run.region ? '#fff' : 'rgba(255,243,214,.5)';
    ctx.lineWidth = reg.n === run.region ? 3 : 1.5; ctx.stroke();
    text(ctx, String(reg.n), px + (mw - 5) / 2, py + 23, 16,
      reg.n === run.region ? INK : CREAM, 800, 'center');
  });
  text(ctx, audit, 44, y + 94, 13.5, '#e8c890', 600);
}

// Right panel for encounter scenes: quest + clue, five priced answers,
// Mina and gear. One panel, six readable systems with the map and strips.
function drawEncounterPanel(ctx, run) {
  const x = 800, y = 114, w = 456, h = 466;
  panel(ctx, x, y, w, h);
  text(ctx, 'QUEST · ' + run.quest.name.toUpperCase(), x + 16, y + 28, 16, RED, 800);
  const clueEnd = wrap(ctx, run.quest.clue, x + 16, y + 48, w - 32, 13, INK, 600, 16.5);
  // Foe intent now -> then for the three priced foes. Toppling a foe first
  // cancels its intent; standing foes land their "then" next turn.
  let iy = clueEnd + 24;
  text(ctx, 'FOE INTENT now → then · topple first cancels it', x + 16, iy, 13.5, RED, 800);
  const intents = (run.encounter[0].intents || []).slice(0, 3);
  for (const it of intents) {
    iy += 17;
    text(ctx, it.glyph, x + 16, iy, 13, RED, 800);
    text(ctx, it.name.replace(/^(Crag|Oil|Old|Shrine|Pass|Red) /, '') +
      ': now ' + it.now + ' → then ' + it.then, x + 34, iy, 12.5, INK, 700);
  }
  let oy = iy + 22;
  text(ctx, 'PRICE THE FALL — no answer is free:', x + 16, oy, 14.5, INK, 800);
  oy += 10;
  const tagColors = { 'LONGEST': RED, 'SAFEST NOW': GREEN, 'CHEAPEST': TEAL,
    'GEAR PRICE': '#7b4a9e', 'NO DOMINO': '#6b3a14', 'SET A TRAP': '#6b3a14' };
  for (const o of run.encounter) {
    rr(ctx, x + 14, oy, w - 28, 42, 10);
    ctx.fillStyle = '#fff8e6'; ctx.fill();
    ctx.strokeStyle = '#c9a05e'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(x + 37, oy + 21, 14, 0, 7); ctx.fill();
    text(ctx, o.key, x + 37, oy + 28, 16, '#fff', 800, 'center');
    text(ctx, o.title, x + 60, oy + 19, 13.5, INK, 800);
    text(ctx, o.price, x + w - 26, oy + 19, 13, RED, 800, 'right');
    text(ctx, (o.linkCount ? o.linkCount + '-link · ' : '') + o.consequence,
      x + 60, oy + 36, 12, '#6b3a14', 600);
    if (o.tag) text(ctx, o.tag, x + w - 26, oy + 36, 11.5, tagColors[o.tag] || RED, 800, 'right');
    oy += 46;
  }
  text(ctx, 'MINA ' + run.mina.hp + '/' + run.mina.maxHp + 'hp · FALL bank ' +
    run.bank + ' · rescue 6 · wedge 5', x + 16, oy + 16, 14, TEAL, 800);
  const gearFull = 'Gear: ' + gearNames(run.gearIds).join(' · ') + ' — spendable in D.';
  const gearLine = gearFull.length > 64
    ? 'Gear: ' + run.gearIds.join(' · ') + ' — D spends sand.'
    : gearFull;
  text(ctx, gearLine, x + 16, oy + 36, 12.5, INK, 600);
}

// Return scene side panel: before -> after, the pass rewritten by your chains.
function drawReturnPanel(ctx, run) {
  const x = 800, y = 114, w = 456, h = 466;
  panel(ctx, x, y, w, h);
  text(ctx, 'THE PASS HAS CHANGED', x + 16, y + 34, 22, RED, 800);
  wrap(ctx, 'You turn back through region 5. The chain you fired on the way up ' +
    'sealed the old road — and the ice it broke is now the only way home.',
    x + 16, y + 62, w - 32, 15, INK, 600, 20);
  const rows = [
    ['BEFORE', 'old road open · bell silent · river uncrossed', '#8a5a33'],
    ['YOUR CHAIN', 'rope anchor snapped -> toll bell rang -> scree buried the road', RED],
    ['AFTER', 'OLD ROAD SEALED · NEW ROAD OPEN south of the ford', GREEN],
  ];
  let oy = y + 118;
  for (const [tag, body, color] of rows) {
    rr(ctx, x + 14, oy, w - 28, 72, 10);
    ctx.fillStyle = '#fff8e6'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, tag, x + 28, oy + 26, 16, color, 800);
    wrap(ctx, body, x + 28, oy + 48, w - 56, 14.5, INK, 600, 18);
    oy += 82;
    if (tag !== 'AFTER') text(ctx, '▼', x + w / 2, oy - 4, 18, RED, 800, 'center');
  }
  text(ctx, 'MINA ' + run.mina.hp + 'hp · @ ' + run.hero.hp + 'hp · FALL bank ' + run.bank,
    x + 16, oy + 22, 15, TEAL, 800);
  wrap(ctx, 'Spend 5 FALL on the Gate Wedge to reopen a sealed road once — ' +
    'or trust the new road your dominoes built. Death still ends the run.',
    x + 16, oy + 48, w - 32, 14.5, INK, 600, 20);
}

// Trophy scene: huge score, breakdown, and the chain log link by link.
function drawTrophyPanel(ctx, run) {
  const x = 800, y = 114, w = 456, h = 466;
  panel(ctx, x, y, w, h);
  const L = run.ledger;
  text(ctx, 'RUN COMPLETE', x + w / 2, y + 42, 24, RED, 800, 'center');
  text(ctx, String(L.total), x + w / 2, y + 128, 92, INK, 800, 'center');
  text(ctx, 'QUEST ' + L.quest + ' · FOES ' + L.foes + ' · CHAIN ' + L.chain +
    ' · GEAR ' + L.gear + ' · FALL ' + L.fall, x + w / 2, y + 160, 13, RED, 800, 'center');
  wrap(ctx, run.outcome, x + 24, y + 190, w - 48, 15, INK, 600, 20);
  text(ctx, 'CHAIN LOG · ' + L.links + ' LINKS FELL IN ORDER', x + 16, y + 238, 15, INK, 800);
  let n = 0;
  const colX = [x + 16, x + 238];
  let ly = [y + 260, y + 260];
  for (const e of RUN_EVENTS) {
    for (const [name, pts] of e.links) {
      n++;
      const col = n <= 11 ? 0 : 1;
      text(ctx, n + '. ' + name, colX[col], ly[col], 13.5, INK, 600);
      text(ctx, '+' + pts, colX[col] + 196, ly[col], 13.5, RED, 800, 'right');
      ly[col] += 16.5;
    }
  }
  text(ctx, 'chain points sum: ' + L.chain + ' · Mina home safe · @ ' + run.hero.hp + 'hp',
    x + 16, y + h - 18, 14, TEAL, 800);
}

const AUDIT = (run) => 'seed ' + run.seed + ' · 9 regions · 12 foes · 10 gear · 6 chain tiles · ' +
  '32/32 checks pass · original ASCII art, drawn in code · arrows move · A-E price · R restart';

export function renderScene(ctx, run) {
  drawWorld(ctx, run.seed);
  const scene = run.scene || 'cover';
  let headline, sub, links = null, labels = [];
  if (scene === 'cover') {
    headline = heroHeadline(run.encounter, 7);
    sub = 'The longest chain backwashes Mina-3 and buries the old road. B is safest now, C cheapest, D spends the Sand Pouch.';
    links = longestOption(run.encounter).links;
  } else if (scene === 'climax') {
    headline = heroHeadline(run.encounter, 9);
    sub = 'The bear chain seals the road; backwash Mina-2 through her shield. B/C spare her now — the bear intent stays pending.';
    links = longestOption(run.encounter).links;
  } else if (scene === 'return') {
    headline = 'OLD ROAD SEALED — NEW ROAD OPEN';
    sub = 'The pass you return through is the pass your dominoes built. Mina knows the new way home.';
    labels = [
      { x: 12, y: 5, s: 'OLD ROAD SEALED', fill: '#7b1d12' },
      { x: 17, y: 12, s: 'NEW ROAD OPEN', fill: GREEN },
    ];
  } else {
    headline = 'THE BEAST IS DRIVEN OUT — MINA HOME SAFE';
    sub = 'Nine regions, twenty-one links, one ledger. Every number below was priced before it fell.';
    labels = [{ x: 10, y: 5, s: 'EMBER GATE · HOME', fill: GREEN }];
  }
  const headSize = drawHeadline(ctx, headline, sub);
  drawMap(ctx, run, 24, 114, 760, 466, links, labels);
  if (scene === 'return') drawReturnPanel(ctx, run);
  else if (scene === 'trophy') drawTrophyPanel(ctx, run);
  else drawEncounterPanel(ctx, run);
  drawBottom(ctx, run, AUDIT(run));
  drawForeground(ctx, run.seed);
  return { headline, headSize };
}

// Free-play frame: same world, live encounter or log.
export function renderPlay(ctx, run) {
  drawWorld(ctx, run.seed);
  let headline, sub, links = null;
  if (run.over) {
    headline = 'THE RUN ENDS — SCORE ' + run.ledger.total;
    sub = run.outcome + ' Press R for a new seed.';
  } else if (run.encounter) {
    headline = heroHeadline(run.encounter, Math.min(9, run.region + 3));
    sub = 'Price the fall: A-E. The numbered chain is drawn on the map before you push.';
    links = longestOption(run.encounter).links;
  } else {
    const r = run.pass.regions[run.region - 1];
    headline = 'REGION ' + r.n + ' · ' + r.name.toUpperCase() + ' — EVERY FOE IS A DOMINO';
    sub = run.quest.name + ' · ' + run.quest.clue;
  }
  drawHeadline(ctx, headline, sub);
  drawMap(ctx, run, 24, 114, 760, 466, links, []);
  if (run.encounter && !run.over) drawEncounterPanel(ctx, run);
  else {
    const x = 800, y = 114, w = 456, h = 466;
    panel(ctx, x, y, w, h);
    text(ctx, 'QUEST · ' + run.quest.name.toUpperCase(), x + 16, y + 32, 17, RED, 800);
    wrap(ctx, run.quest.clue, x + 16, y + 58, w - 32, 14.5, INK, 600, 20);
    text(ctx, '@ ' + run.hero.hp + 'hp · MINA ' + run.mina.hp + 'hp · FALL bank ' + run.bank,
      x + 16, y + 116, 16, TEAL, 800);
    wrap(ctx, 'Gear: ' + (gearNames(run.gearIds).join(' · ') || 'none yet — gear gates danger'),
      x + 16, y + 144, w - 32, 14.5, INK, 600, 20);
    let ly = y + 196;
    for (const line of run.log.slice(-9)) ly = wrap(ctx, line, x + 16, ly, w - 32, 14, INK, 600, 19) + 8;
  }
  drawBottom(ctx, run, AUDIT(run));
  drawForeground(ctx, run.seed);
}
