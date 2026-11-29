// The move list: every strike in NEON CLASH with its own reach, speed and
// recovery, so the match-up rewards reading your opponent. Times are in
// seconds at the fixed 60 Hz step: startup (wind-up), active (can hit),
// recovery (vulnerable tail). `reach` is how far the strike extends past the
// fighter's front edge; `heightBand` says which part of the opponent it can
// touch ('high', 'mid', 'low', 'air'). Blocking stops high and mid strikes;
// lows must be blocked crouching, and jumps clear lows entirely.

export const MOVES = {
  jab: {
    id: 'jab', name: 'Quick Jab', kind: 'strike',
    startup: 0.07, active: 0.08, recovery: 0.16,
    reach: 62, heightBand: 'mid', damage: 5, chip: 1,
    pushback: 90, hitstun: 0.22, blockstun: 0.14, meterGain: 7,
    pose: 'jab',
  },
  heavy: {
    id: 'heavy', name: 'Roundhouse', kind: 'strike',
    startup: 0.18, active: 0.1, recovery: 0.34,
    reach: 98, heightBand: 'mid', damage: 11, chip: 2,
    pushback: 220, hitstun: 0.36, blockstun: 0.22, meterGain: 10,
    pose: 'kick',
  },
  sweep: {
    id: 'sweep', name: 'Low Sweep', kind: 'strike',
    startup: 0.14, active: 0.1, recovery: 0.3,
    reach: 88, heightBand: 'low', damage: 8, chip: 1,
    pushback: 160, hitstun: 0.42, blockstun: 0.18, meterGain: 8,
    pose: 'sweep',
  },
  upper: {
    id: 'upper', name: 'Rising Upper', kind: 'strike',
    startup: 0.11, active: 0.12, recovery: 0.38,
    reach: 54, heightBand: 'air', damage: 9, chip: 1,
    pushback: 120, hitstun: 0.4, blockstun: 0.2, meterGain: 9,
    pose: 'upper',
  },
  airKick: {
    id: 'airKick', name: 'Sky Kick', kind: 'strike',
    startup: 0.09, active: 0.16, recovery: 0.12,
    reach: 78, heightBand: 'air', damage: 7, chip: 1,
    pushback: 140, hitstun: 0.3, blockstun: 0.16, meterGain: 7,
    pose: 'airKick',
  },
  bolt: {
    id: 'bolt', name: 'Energy Bolt', kind: 'projectile',
    startup: 0.16, active: 0.05, recovery: 0.3,
    reach: 0, heightBand: 'mid', damage: 8, chip: 2,
    pushback: 150, hitstun: 0.3, blockstun: 0.18, meterGain: 0,
    meterCost: 35, pose: 'bolt',
  },
};

/** Total seconds a move locks the fighter. */
export function moveDuration(move) {
  return move.startup + move.active + move.recovery;
}

/** Which phase a move is in at `t` seconds: 'startup' | 'active' | 'recovery' | 'done'. */
export function movePhase(move, t) {
  if (t < move.startup) return 'startup';
  if (t < move.startup + move.active) return 'active';
  if (t < moveDuration(move)) return 'recovery';
  return 'done';
}

/**
 * The strike box of a move at its active moment, in arena coordinates
 * (y measured upward from the floor). The box starts at the fighter's front
 * edge and extends `reach` pixels toward the opponent; its vertical band
 * depends on the move: lows hug the floor, mids cover the torso, air moves
 * reach upward to catch jumpers.
 */
export function strikeBox(fighter, move) {
  const front = fighter.x + fighter.facing * (fighter.def.body.width / 2);
  const x = fighter.facing > 0 ? front : front - move.reach;
  let y = 0;
  let h = 60;
  if (move.heightBand === 'low') { y = 0; h = 46; }
  else if (move.heightBand === 'mid') { y = 70; h = 80; }
  else if (move.heightBand === 'air') { y = 60; h = 150; }
  return { x, y: fighter.y + y, w: move.reach, h };
}

/** Can this move be blocked by a defender in the given posture? */
export function canBlock(move, defender) {
  if (defender.airborne) return false;
  if (move.heightBand === 'low') return defender.crouching;
  return true;
}

/** The on-screen move list shown on the title screen and pause panel. */
export const MOVE_LIST_LINES = [
  'Jab — fast, short reach (F / K)',
  'Roundhouse — slow, long reach (G / L)',
  'Low Sweep — crouch + Heavy (S+G / ↓+L)',
  'Rising Upper — crouch + Light (S+F / ↓+K)',
  'Sky Kick — Light while jumping',
  'Energy Bolt — Special, costs meter (H / ;)',
  'Block — hold away or Block key; crouch-block lows',
  'Dash — double-tap toward or away',
];
