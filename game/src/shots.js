// The screenshot scenes behind ?shot=cover|special|block|ko. Each one plays
// the real simulation forward from a fresh match with scripted commands —
// walk in, strike, block, fire a bolt — and stops on the exact frame the
// scene is about, so every screenshot is a genuine render of the game's own
// rules and the same seed always gives the same frame.

import { STEP } from './config.js';
import { PRESS, emptyCommand } from './input.js';
import { EVENT, PHASE } from './world.js';
import { SCREEN } from './render.js';

function cmd(partial) {
  return Object.assign(emptyCommand(), partial);
}

/** Step the world with a command script until `until(state, events)` holds. */
function runUntil(world, script, until, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    const pair = script(world.state, i);
    const events = world.step(STEP, pair[0], pair[1]);
    if (until(world.state, events)) return true;
  }
  return false;
}

function skipIntro(world) {
  runUntil(world, () => [cmd({}), cmd({})], (s) => s.phase === PHASE.FIGHT, 300);
}

/** Both fighters walk together until they are `gap` pixels apart. */
function closeDistance(world, gap) {
  runUntil(world, (s) => {
    const d = s.fighters[1].x - s.fighters[0].x;
    const dir = d > gap ? 1 : 0;
    return [cmd({ dir }), cmd({ dir: -dir })];
  }, (s) => s.fighters[1].x - s.fighters[0].x <= gap + 4, 600);
}

export function stageShot(name, world) {
  world.resetMatch();
  const [a, b] = world.state.fighters;

  if (name === 'title') {
    return { screen: SCREEN.TITLE, mode: 'cpu' };
  }

  skipIntro(world);

  if (name === 'special') {
    // VEXA fires an Energy Bolt across the rooftop; stop with it mid-flight.
    b.meter = 80;
    a.meter = 45;
    let fired = false;
    runUntil(world, (s, i) => {
      const p2 = i === 42 && !fired ? cmd({ press: PRESS.SPECIAL }) : cmd({});
      if (p2.press) fired = true;
      return [cmd({ dir: i < 30 ? 1 : 0 }), p2];
    }, (s) => s.bolts.length > 0 && s.bolts[0].x < 760, 600);
    return { screen: SCREEN.FIGHT, mode: 'cpu' };
  }

  if (name === 'block') {
    // KAIRO jabs into VEXA's guard; stop on the block spark.
    closeDistance(world, 108);
    let jabbed = false;
    runUntil(world, (s, i) => {
      const p1 = i === 4 && !jabbed ? cmd({ press: PRESS.LIGHT }) : cmd({});
      if (p1.press) jabbed = true;
      return [p1, cmd({ block: true })];
    }, (s, events) => (events & EVENT.BLOCK) !== 0, 600);
    return { screen: SCREEN.FIGHT, mode: 'cpu' };
  }

  if (name === 'ko') {
    // A worn-down VEXA takes the final roundhouse; stop on the K.O. beat.
    closeDistance(world, 125);
    b.health = 9;
    b.ghostHealth = 40;
    a.health = 62;
    a.ghostHealth = 62;
    a.wins = 1;
    let kicked = false;
    runUntil(world, (s, i) => {
      const p1 = i === 4 && !kicked ? cmd({ press: PRESS.HEAVY }) : cmd({});
      if (p1.press) kicked = true;
      return [p1, cmd({})];
    }, (s) => s.phase === PHASE.KO && s.phaseTime > 1.9, 1200);
    return { screen: SCREEN.FIGHT, mode: 'cpu' };
  }

  // cover (default): KAIRO's roundhouse connects at full reach, sparks flying.
  closeDistance(world, 150);
  a.health = 78;
  a.ghostHealth = 78;
  b.health = 84;
  b.ghostHealth = 84;
  let kicked = false;
  runUntil(world, (s, i) => {
    const p1 = i === 4 && !kicked ? cmd({ press: PRESS.HEAVY }) : cmd({});
    if (p1.press) kicked = true;
    return [p1, cmd({})];
  }, (s, events) => (events & EVENT.HIT) !== 0, 600);
  return { screen: SCREEN.FIGHT, mode: 'cpu' };
}
