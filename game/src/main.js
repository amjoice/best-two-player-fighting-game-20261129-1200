// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Screens: title (mode select), fight,
// paused, match over. In CPU mode player 2 is driven by ai.js; in two-
// player mode both pads come from the keyboard.
//
// ?seed=N fixes the match's randomness. ?shot=cover|special|block|ko|title
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT, PHASE, createWorld } from './world.js';
import { PRESS, createInput, emptyCommand } from './input.js';
import { createAI } from './ai.js';
import { createAudio } from './audio.js';
import { SCREEN, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.mode, 12.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  const ai = createAI(random, 2);
  let screen = SCREEN.TITLE;
  let mode = 'cpu';
  let accumulator = 0;
  let last = performance.now();
  let time = 0;
  let lastPhase = world.state.phase;

  function startMatch() {
    world.resetMatch();
    screen = SCREEN.FIGHT;
    accumulator = 0;
    audio.unlock();
    audio.announce();
    announce(`Round 1. ${world.state.fighters[0].def.name} versus ${world.state.fighters[1].def.name}.`);
  }

  function padCommand(pad) {
    const cmd = emptyCommand();
    cmd.dir = input.direction(pad);
    cmd.jump = pad.up;
    cmd.crouch = pad.down;
    cmd.block = pad.blockHeld;
    cmd.press = input.takePress(pad);
    cmd.dash = input.takeDash(pad);
    return cmd;
  }

  function handleSystem() {
    const sys = input.takeSystem();
    const click = input.takeClick();
    if (screen === SCREEN.TITLE) {
      if (sys & PRESS.CONFIRM) startMatch();
      return;
    }
    if (screen === SCREEN.OVER) {
      if (sys & PRESS.CONFIRM) startMatch();
      return;
    }
    if (sys & PRESS.PAUSE) {
      screen = screen === SCREEN.PAUSED ? SCREEN.FIGHT : SCREEN.PAUSED;
      announce(screen === SCREEN.PAUSED ? 'Paused.' : 'Fighting.');
    } else if (screen === SCREEN.PAUSED && (sys & PRESS.CONFIRM)) {
      startMatch();
    }
    void click;
  }

  function step() {
    input.tick(STEP);
    const cmdA = padCommand(input.pads[0]);
    const cmdB = mode === 'cpu'
      ? ai.command(world.state.fighters[1], world.state.fighters[0], STEP)
      : padCommand(input.pads[1]);
    const events = world.step(STEP, cmdA, cmdB);
    if (events & EVENT.HIT) audio.hit(world.state.shake > 6);
    if (events & EVENT.BLOCK) audio.block();
    if (events & EVENT.BOLT) audio.bolt();
    if (events & EVENT.KO) {
      audio.ko();
      announce(`K.O. ${world.state.fighters[world.state.roundWinner].def.name} takes the round.`);
    }
    if (events & EVENT.MATCH) {
      screen = SCREEN.OVER;
      announce(`${world.state.fighters[world.state.winner].def.name} wins the match.`);
    }
    if (world.state.phase === PHASE.FIGHT && lastPhase === PHASE.INTRO) {
      audio.announce();
      announce('Fight!');
    }
    lastPhase = world.state.phase;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += 1 / 60;
    handleSystem();
    if (screen === SCREEN.FIGHT) {
      while (accumulator >= STEP && screen === SCREEN.FIGHT) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, mode, time);
  }

  window.addEventListener('keydown', (event) => {
    if (screen !== SCREEN.TITLE) return;
    if (event.code === 'Digit1') { mode = 'cpu'; audio.select(); }
    if (event.code === 'Digit2') { mode = 'versus'; audio.select(); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN.FIGHT) screen = SCREEN.PAUSED;
  });

  announce('NEON CLASH. Press Enter or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
