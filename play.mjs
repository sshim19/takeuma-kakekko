/** 起動。エンジン（engine/）と描画・配線（render/game.mjs）をつなぐだけ。 */
import { courseFor, practiceCourse, cueInterval } from "./engine/course.mjs";
import { createRun, pointer, advance, view, drainEvents } from "./engine/sim.mjs";
import { mihonRun, traceOf, ghostAt } from "./engine/ghost.mjs";
import { resultOf } from "./engine/result.mjs";
import { createGame } from "./render/game.mjs";

const engine = {
  courseFor,
  practiceCourse,
  cueInterval,
  createRun,
  pointer,
  advance,
  view,
  drainEvents,
  mihonRun,
  traceOf,
  ghostAt,
  resultOf,
};

let storage = null;
try {
  storage = window.localStorage;
} catch {
  storage = null;
}

const game = createGame({
  document,
  window,
  engine,
  storage,
  AudioContextCtor: window.AudioContext || window.webkitAudioContext,
});
game.start();
globalThis.__takeumaQa = game.qa;
