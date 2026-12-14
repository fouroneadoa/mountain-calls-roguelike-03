// scenery.js — the world behind the board: red-rock canyon at noon.
// Ochre sky and white summit band far above (background), red canyon walls
// and a turquoise river in the middle, black pine silhouettes in front
// (foreground), one sun from the upper left, hand grain over it all.

import { rngFrom } from './world.js';

export const W = 1280, H = 720;
const TURQ = '#19b3a6';

// Background world: noon sky, white peaks, red canyon walls, turquoise river,
// black pines in front, grain. Same world behind every frame.
export function drawWorld(ctx, seed) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f7c873'); sky.addColorStop(0.45, '#eda95c');
  sky.addColorStop(1, '#d97e3f');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Sun, upper left — the one light direction for every shadow.
  const sun = ctx.createRadialGradient(150, 70, 8, 150, 70, 190);
  sun.addColorStop(0, 'rgba(255,246,200,.95)'); sun.addColorStop(1, 'rgba(255,246,200,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, 420, 320);
  ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(150, 70, 34, 0, 7); ctx.fill();
  // Far layer: white summit band.
  const rng = rngFrom('peaks:' + seed);
  ctx.fillStyle = '#f8ead2';
  ctx.beginPath(); ctx.moveTo(0, 118);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x + 32, 34 + rng() * 42), ctx.lineTo(x + 64, 108 + rng() * 18);
  ctx.lineTo(W, 150); ctx.lineTo(0, 150); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(200,120,70,.35)';
  ctx.beginPath(); ctx.moveTo(0, 132);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x + 32, 74 + rng() * 30), ctx.lineTo(x + 64, 126);
  ctx.lineTo(W, 160); ctx.lineTo(0, 160); ctx.closePath(); ctx.fill();
  // Mid layer: red canyon walls left and right, strata lines.
  for (const side of [0, 1]) {
    const grad = ctx.createLinearGradient(side ? W : 0, 0, side ? W - 300 : 300, 0);
    grad.addColorStop(0, '#8e2f16'); grad.addColorStop(1, 'rgba(168,60,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (!side) { ctx.moveTo(0, 130); ctx.lineTo(210, 210); ctx.lineTo(120, 430); ctx.lineTo(190, 720); ctx.lineTo(0, 720); }
    else { ctx.moveTo(W, 130); ctx.lineTo(W - 230, 230); ctx.lineTo(W - 110, 450); ctx.lineTo(W - 200, 720); ctx.lineTo(W, 720); }
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,30,12,.5)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath(); ctx.moveTo(0, 210 + i * 62);
    ctx.quadraticCurveTo(120, 190 + i * 62, 205 - i * 9, 235 + i * 58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W, 220 + i * 60);
    ctx.quadraticCurveTo(W - 130, 200 + i * 60, W - 215 + i * 8, 245 + i * 56); ctx.stroke();
  }
  // Turquoise river cutting across the canyon floor.
  ctx.strokeStyle = TURQ; ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, 640);
  ctx.bezierCurveTo(330, 560, 560, 680, 850, 600);
  ctx.bezierCurveTo(1040, 548, 1180, 610, 1300, 566); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-20, 632);
  ctx.bezierCurveTo(330, 552, 560, 672, 850, 592);
  ctx.bezierCurveTo(1040, 540, 1180, 602, 1300, 558); ctx.stroke();
  // Foreground: black pine silhouettes along the bottom edge.
  const prng = rngFrom('pines:' + seed);
  ctx.fillStyle = '#1d120b';
  for (let x = -10; x < W + 20; x += 34) {
    const hgt = 52 + prng() * 74, wdt = 15 + prng() * 12;
    ctx.beginPath();
    ctx.moveTo(x, H); ctx.lineTo(x + wdt, H - hgt); ctx.lineTo(x + wdt * 2, H);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x + wdt - 2, H - 16, 4, 16);
  }
  // Hand grain over everything.
  const grng = rngFrom('grain:' + seed);
  ctx.fillStyle = 'rgba(43,20,8,.16)';
  for (let i = 0; i < 900; i++) ctx.fillRect(grng() * W, grng() * H, 1.6, 1.6);
  ctx.fillStyle = 'rgba(255,246,200,.20)';
  for (let i = 0; i < 500; i++) ctx.fillRect(grng() * W, grng() * H, 1.4, 1.4);
}

// Foreground layer over the panel edges: black pines at the corners and the
// turquoise river in the gap — depth you can see, not just claim.
export function drawForeground(ctx, seed) {
  ctx.strokeStyle = TURQ; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 587);
  ctx.bezierCurveTo(360, 580, 720, 594, 1280, 584); ctx.stroke();
  const rng = rngFrom('fg-pines:' + seed);
  ctx.fillStyle = '#160d07';
  for (const baseX of [-8, 1246]) {
    const hgt = 58 + rng() * 30, wdt = 15 + rng() * 7;
    ctx.beginPath();
    ctx.moveTo(baseX, H); ctx.lineTo(baseX + wdt, H - hgt); ctx.lineTo(baseX + wdt * 2, H);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(baseX + 4, H - hgt * 0.45); ctx.lineTo(baseX + wdt, H - hgt * 1.12);
    ctx.lineTo(baseX + wdt * 2 - 4, H - hgt * 0.45); ctx.closePath(); ctx.fill();
  }
}

