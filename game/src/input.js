// input.js — keyboard turns. Arrows/WASD move @ one cell (Mina follows);
// when an encounter is priced on screen, A-E chooses the fall; R starts a
// new seeded run. Death ends the run — there is no undo for a domino.

import { moveHero, applyOption, newRun } from './state.js';

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

export function handleKey(run, key, seedText) {
  if (key === 'r' || key === 'R') return newRun(seedText + '-' + (run.turn + 1));
  if (run.over) return run;
  const upper = key.toUpperCase();
  if (run.encounter && 'ABCDE'.includes(upper)) {
    const option = run.encounter.find((o) => o.key === upper);
    if (option) return applyOption(run, option);
  }
  const move = MOVES[key] || MOVES[key.toLowerCase()];
  if (move) return moveHero(run, move[0], move[1]);
  return run;
}

export function bindKeyboard(getRun, setRun, seedText, redraw) {
  window.addEventListener('keydown', (ev) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '];
    if (keys.includes(ev.key)) ev.preventDefault();
    setRun(handleKey(getRun(), ev.key, seedText));
    redraw();
  });
}
