// main.js — boot. ?shot=cover|climax|return|trophy renders one story scene
// of the demo run (the screenshots); no shot parameter plays the real game
// on ?seed= (default domino-1412). Desktop Chrome, offline, no network.

import { newRun, sceneRun, DEMO_SEED } from './state.js';
import { renderScene, renderPlay, W, H } from './render.js';
import { bindKeyboard } from './input.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || DEMO_SEED;
const shot = params.get('shot');
const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');

if (shot && ['cover', 'climax', 'return', 'trophy'].includes(shot)) {
  renderScene(ctx, sceneRun(shot));
} else {
  let run = newRun(seed);
  const redraw = () => renderPlay(ctx, run);
  bindKeyboard(() => run, (next) => { run = next; }, seed, redraw);
  redraw();
}
