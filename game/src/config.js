// NEON CLASH — every tuning number and colour in one place. The arena is a
// fixed 1280x720 logical stage; the renderer scales it to the window, so no
// rule below depends on the screen size. All combat numbers live here or in
// moves.js, never buried inside the simulation.

export const ARENA = { width: 1280, height: 720, floorY: 618, leftWall: 70, rightWall: 1210 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const MATCH = {
  roundsToWin: 2,        // best of three
  roundSeconds: 60,      // a round that times out goes to the healthier fighter
  announceSeconds: 1.1,  // "ROUND 1" / "FIGHT!" pacing
  koSeconds: 2.2,        // slow-motion KO beat before the next round
  health: 100,
  meterMax: 100,
};

export const PHYSICS = {
  gravity: 2600,         // px per second squared
  jumpVelocity: 1080,
  walkSpeed: 340,
  dashSpeed: 820,
  dashSeconds: 0.16,
  pushApart: 46,         // minimum centre distance between the two fighters
  friction: 0.82,        // knockback decay per step while grounded
};

export const FEEL = {
  hitstopHit: 0.055,     // freeze-frame on a clean hit, seconds
  hitstopBlock: 0.03,
  hitstopKo: 0.16,
  shakeHit: 5,
  shakeHeavy: 9,
  shakeKo: 14,
  koSlowmo: 0.35,        // time scale during the KO beat
  bufferSeconds: 0.12,   // input buffer: a press slightly early still counts
};

export const PALETTE = {
  skyTop: '#141233',
  skyMid: '#2a1b52',
  skyLow: '#6b2a6e',
  sun: '#ff9a5c',
  skylineFar: '#241a4d',
  skylineNear: '#170f38',
  roof: '#1d1838',
  roofEdge: '#3ff2d8',
  rain: 'rgba(150,200,255,0.35)',
  panel: 'rgba(12,10,32,0.88)',
  panelEdge: '#3ff2d8',
  text: '#f4f6ff',
  muted: '#a9b2d8',
  gold: '#ffd166',
  healthFull: '#37e08b',
  healthHurt: '#ff5964',
  healthGhost: '#ffe9a8',
  meter: '#4cc9f0',
  p1: '#2ee6c8',
  p1Dark: '#0e7a6d',
  p1Accent: '#d8fff7',
  p2: '#ff4fa3',
  p2Dark: '#8f2160',
  p2Accent: '#ffe0f1',
  sparkHit: '#fff3b0',
  sparkBlock: '#9be7ff',
  boltP1: '#54ffe0',
  boltP2: '#ff7ac0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const TITLE_FONT = '900 %spx "Arial Black", system-ui, sans-serif';

/** Where the best-of record is kept between visits (this browser only). */
export const RECORD_KEY = 'neon-clash.record';
