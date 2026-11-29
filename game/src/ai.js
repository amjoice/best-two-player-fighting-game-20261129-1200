// The CPU opponent: a small state machine that reads distance and the
// player's posture, so solo play still teaches the match-up — it blocks
// highs standing and lows crouching, punishes whiffed roundhouses, jumps
// sweeps sometimes, and spends meter on bolts at range. Reaction speed and
// aggression scale with difficulty (1 = casual, 2 = standard, 3 = fierce).

import { PRESS, emptyCommand } from './input.js';
import { STATE } from './fighters.js';
import { MOVES, movePhase } from './moves.js';

export function createAI(random, difficulty) {
  const reaction = [0, 0.34, 0.22, 0.13][difficulty] || 0.22;
  const aggression = [0, 0.35, 0.55, 0.75][difficulty] || 0.55;
  let thinkTimer = 0;
  let plan = emptyCommand();
  let planFor = 0;

  function decide(me, foe) {
    const cmd = emptyCommand();
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;

    // React to an incoming strike: block (crouch against lows), sometimes jump.
    if (foe.state === STATE.ATTACK && foe.move && movePhase(foe.move, foe.moveTime) !== 'done') {
      const band = foe.move.heightBand;
      if (dist < 200) {
        if (band === 'low' && random() < 0.25) { cmd.jump = true; return cmd; }
        cmd.block = true;
        cmd.crouch = band === 'low';
        cmd.dir = -toward;
        return cmd;
      }
    }
    // Punish a whiffed heavy: walk in and jab.
    if (foe.state === STATE.ATTACK && foe.move && foe.move.id === 'heavy' &&
        movePhase(foe.move, foe.moveTime) === 'recovery' && dist < 170) {
      cmd.dir = toward;
      cmd.press = PRESS.LIGHT;
      return cmd;
    }
    // At bolt range with meter: fire one.
    if (dist > 340 && me.meter >= (MOVES.bolt.meterCost || 0) && random() < aggression) {
      cmd.press = PRESS.SPECIAL;
      return cmd;
    }
    // Jump in occasionally from mid range.
    if (dist > 240 && dist < 380 && random() < 0.18) {
      cmd.jump = true;
      cmd.dir = toward;
      return cmd;
    }
    // In strike range: mix jab, heavy and sweep so blocking is a guess.
    if (dist < 150) {
      const roll = random();
      if (roll < 0.42) cmd.press = PRESS.LIGHT;
      else if (roll < 0.68) cmd.press = PRESS.HEAVY;
      else if (roll < 0.86) { cmd.crouch = true; cmd.press = PRESS.HEAVY; }
      else if (roll < 0.95) { cmd.crouch = true; cmd.press = PRESS.LIGHT; }
      else { cmd.block = true; cmd.dir = -toward; }
      return cmd;
    }
    // Airborne: throw the sky kick on the way down.
    if (me.airborne && dist < 160) {
      cmd.press = PRESS.LIGHT;
      return cmd;
    }
    // Otherwise close the distance, dashing sometimes.
    cmd.dir = toward;
    if (dist > 420 && random() < 0.3) cmd.dash = toward;
    return cmd;
  }

  return {
    /** The command set for this step, re-decided every `reaction` seconds. */
    command(me, foe, dt) {
      thinkTimer -= dt;
      if (thinkTimer <= 0) {
        plan = decide(me, foe);
        planFor = reaction * (0.7 + random() * 0.6);
        thinkTimer = planFor;
      }
      return plan;
    },
  };
}
