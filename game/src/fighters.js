// The two fighters of NEON CLASH: original characters with distinct
// silhouettes, colours and fighting styles. KAIRO is lean and fast, built
// around quick jabs and a rising upper; VEXA is broader and heavier, built
// around a long roundhouse and a sweeping low. The renderer draws each one
// from these proportions, so the look and the hitboxes always agree.

export const FIGHTERS = [
  {
    id: 'kairo',
    name: 'KAIRO',
    title: 'The Rooftop Runner',
    style: 'Fast hands, rising upper, quick feet.',
    // Body proportions in pixels (standing height ~168).
    body: { width: 52, height: 168, headR: 17, shoulderW: 36, hipW: 26, limbW: 15 },
    colors: { main: '#2ee6c8', dark: '#0e7a6d', accent: '#d8fff7', skin: '#f2c29b', hair: '#123a4d' },
    walkScale: 1.08,
    damageScale: 0.95,
    specialName: 'Sky Fang',
  },
  {
    id: 'vexa',
    name: 'VEXA',
    title: 'The Neon Bruiser',
    style: 'Long kicks, heavy sweeps, big damage.',
    body: { width: 62, height: 176, headR: 18, shoulderW: 44, hipW: 32, limbW: 17 },
    colors: { main: '#ff4fa3', dark: '#8f2160', accent: '#ffe0f1', skin: '#c98a5e', hair: '#3d0f2e' },
    walkScale: 0.94,
    damageScale: 1.1,
    specialName: 'Pulse Wave',
  },
];

/** Fighter state names, shared by the simulation and the renderer. */
export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  CROUCH: 'crouch',
  JUMP: 'jump',
  DASH: 'dash',
  BLOCK: 'block',
  ATTACK: 'attack',
  HURT: 'hurt',
  BLOCKSTUN: 'blockstun',
  KO: 'ko',
  WIN: 'win',
};

/** A fresh fighter instance at a starting position, facing the opponent. */
export function createFighter(def, x, facing, health) {
  return {
    def,
    x,                       // centre x on the arena
    y: 0,                    // height above the floor (0 = grounded)
    vx: 0,
    vy: 0,
    facing,                  // 1 = faces right, -1 = faces left
    health,
    ghostHealth: health,     // the white "recent damage" bar that drains slowly
    meter: 0,
    state: STATE.IDLE,
    stateTime: 0,
    move: null,              // the move being performed, from moves.js
    moveTime: 0,
    moveHitDone: false,
    blocking: false,
    crouching: false,
    airborne: false,
    dashTime: 0,
    wins: 0,
    flash: 0,                // white flash timer after taking a hit
  };
}

/** The fighter's hurtbox: what an opponent's strike must overlap to land. */
export function hurtbox(fighter) {
  const b = fighter.def.body;
  const crouchScale = fighter.crouching ? 0.68 : 1;
  const h = b.height * crouchScale;
  return {
    x: fighter.x - b.width / 2,
    y: fighter.y,            // bottom edge, height above floor
    w: b.width,
    h,
  };
}

/** True when two boxes overlap (y measured upward from the floor). */
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
