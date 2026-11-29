// The match simulation: two fighters, projectiles, hit sparks and the round
// flow, with no drawing and no browser in it. step() advances one fixed
// 1/60 s step from two command sets (one per fighter) and returns event
// flags so the caller can play sounds and announcements. Hitstop freezes
// the action for a few frames on every landed blow — the classic fighting
// game "thunk" — and the KO beat runs in slow motion.

import { ARENA, FEEL, MATCH, PHYSICS } from './config.js';
import { FIGHTERS, STATE, boxesOverlap, createFighter, hurtbox } from './fighters.js';
import { MOVES, canBlock, movePhase, strikeBox } from './moves.js';

export const EVENT = {
  HIT: 1, BLOCK: 2, WHIFF: 4, BOLT: 8, KO: 16, ROUND: 32, MATCH: 64, TIMEUP: 128,
};

export const PHASE = { INTRO: 'intro', FIGHT: 'fight', KO: 'ko', MATCHOVER: 'matchover' };

const START_X = [380, 900];

export function createWorld(random) {
  const fighters = [
    createFighter(FIGHTERS[0], START_X[0], 1, MATCH.health),
    createFighter(FIGHTERS[1], START_X[1], -1, MATCH.health),
  ];
  const bolts = [];
  const sparks = [];
  const state = {
    fighters, bolts, sparks,
    phase: PHASE.INTRO,
    phaseTime: 0,
    round: 1,
    timer: MATCH.roundSeconds,
    hitstop: 0,
    shake: 0,
    winner: -1,          // fighter index once the match is decided
    roundWinner: -1,
    announcement: '',
    elapsed: 0,
  };

  function resetFighter(f, index) {
    const fresh = createFighter(f.def, START_X[index], index === 0 ? 1 : -1, MATCH.health);
    fresh.wins = f.wins;
    fresh.meter = f.meter;
    Object.assign(f, fresh);
  }

  function startRound() {
    fighters.forEach(resetFighter);
    bolts.length = 0;
    sparks.length = 0;
    state.timer = MATCH.roundSeconds;
    state.phase = PHASE.INTRO;
    state.phaseTime = 0;
    state.roundWinner = -1;
    state.announcement = `ROUND ${state.round}`;
  }

  function resetMatch() {
    for (const f of fighters) { f.wins = 0; f.meter = 0; }
    state.round = 1;
    state.winner = -1;
    state.elapsed = 0;
    startRound();
  }

  function spawnSparks(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      sparks.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
        life: 0.28 + random() * 0.2, maxLife: 0.48, color,
      });
    }
  }

  function isBusy(f) {
    return f.state === STATE.ATTACK || f.state === STATE.HURT ||
      f.state === STATE.BLOCKSTUN || f.state === STATE.KO || f.state === STATE.WIN;
  }

  function startMove(f, move) {
    f.state = STATE.ATTACK;
    f.stateTime = 0;
    f.move = move;
    f.moveTime = 0;
    f.moveHitDone = false;
    if (move.kind === 'projectile') f.meter = Math.max(0, f.meter - (move.meterCost || 0));
  }

  function applyHit(attacker, defender, move, atX, atY) {
    const damage = Math.round(move.damage * attacker.def.damageScale);
    const blocked = defender.blocking && canBlock(move, defender) && !defender.airborne;
    attacker.meter = Math.min(MATCH.meterMax, attacker.meter + move.meterGain);
    if (blocked) {
      defender.health = Math.max(1, defender.health - move.chip);
      defender.state = STATE.BLOCKSTUN;
      defender.stateTime = 0;
      defender.vx = attacker.facing * move.pushback * 0.7;
      state.hitstop = Math.max(state.hitstop, FEEL.hitstopBlock);
      state.shake = Math.max(state.shake, 2);
      spawnSparks(atX, atY, '#9be7ff', 6, 260);
      return EVENT.BLOCK;
    }
    defender.health = Math.max(0, defender.health - damage);
    defender.flash = 0.12;
    defender.state = STATE.HURT;
    defender.stateTime = 0;
    defender.move = null;
    defender.vx = attacker.facing * move.pushback;
    if (defender.airborne) defender.vy = Math.max(defender.vy, 320);
    state.hitstop = Math.max(state.hitstop, move.damage >= 9 ? FEEL.hitstopHit * 1.5 : FEEL.hitstopHit);
    state.shake = Math.max(state.shake, move.damage >= 9 ? FEEL.shakeHeavy : FEEL.shakeHit);
    spawnSparks(atX, atY, '#fff3b0', move.damage >= 9 ? 14 : 9, 340);
    return EVENT.HIT;
  }

  function checkStrike(attacker, defender) {
    const move = attacker.move;
    if (!move || attacker.moveHitDone || move.kind !== 'strike') return 0;
    if (movePhase(move, attacker.moveTime) !== 'active') return 0;
    const box = strikeBox(attacker, move);
    if (!boxesOverlap(box, hurtbox(defender))) return 0;
    attacker.moveHitDone = true;
    const cx = defender.x;
    const cy = defender.y + defender.def.body.height * 0.55;
    return applyHit(attacker, defender, move, cx, cy);
  }

  function fireBolt(f) {
    bolts.push({
      x: f.x + f.facing * 44, y: f.y + 96, vx: f.facing * 620,
      owner: fighters.indexOf(f), move: MOVES.bolt, life: 1.6,
    });
    state.boltFired = true;
  }

  function stepFighter(f, foe, cmd, dt) {
    f.stateTime += dt;
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
    // The ghost health bar drains toward the real one.
    if (f.ghostHealth > f.health) f.ghostHealth = Math.max(f.health, f.ghostHealth - 26 * dt);
    else f.ghostHealth = f.health;

    if (f.state === STATE.HURT || f.state === STATE.BLOCKSTUN) {
      const stun = f.state === STATE.HURT ? 0.3 : 0.18;
      if (f.stateTime >= stun) { f.state = STATE.IDLE; f.stateTime = 0; }
    }

    if (f.state === STATE.ATTACK && f.move) {
      f.moveTime += dt;
      if (f.move.kind === 'projectile' && !f.moveHitDone && f.moveTime >= f.move.startup) {
        f.moveHitDone = true;
        fireBolt(f);
      }
      if (movePhase(f.move, f.moveTime) === 'done') {
        f.move = null;
        f.state = f.airborne ? STATE.JUMP : STATE.IDLE;
        f.stateTime = 0;
      }
    }

    if (!isBusy(f) && state.phase === PHASE.FIGHT) {
      f.crouching = cmd.crouch && !f.airborne;
      const away = cmd.dir === -f.facing;
      f.blocking = !f.airborne && (cmd.block || away) && cmd.press === 0;
      if (f.blocking) { f.state = STATE.BLOCK; f.vx = 0; }
      else if (f.crouching) { f.state = STATE.CROUCH; f.vx = 0; }

      if (cmd.dash !== 0 && !f.airborne) {
        f.dashTime = PHYSICS.dashSeconds;
        f.vx = cmd.dash * PHYSICS.dashSpeed;
        f.state = STATE.DASH;
      } else if (cmd.jump && !f.airborne) {
        f.vy = PHYSICS.jumpVelocity;
        f.airborne = true;
        f.state = STATE.JUMP;
        f.vx = cmd.dir * PHYSICS.walkSpeed * 0.7;
      } else if (cmd.press !== 0) {
        const move = pickMove(f, cmd);
        if (move) startMove(f, move);
      } else if (!f.airborne && !f.blocking && !f.crouching) {
        f.vx = cmd.dir * PHYSICS.walkSpeed * f.def.walkScale;
        f.state = cmd.dir !== 0 ? STATE.WALK : STATE.IDLE;
      }
    }

    if (f.dashTime > 0) {
      f.dashTime -= dt;
      if (f.dashTime <= 0 && f.state === STATE.DASH) { f.state = STATE.IDLE; f.vx = 0; }
    }

    // Gravity and floor.
    if (f.airborne || f.y > 0) {
      f.vy -= PHYSICS.gravity * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0; f.airborne = false;
        if (f.state === STATE.JUMP) f.state = STATE.IDLE;
      }
    }

    // Horizontal motion: walk velocity is set directly; knockback decays.
    if (f.state === STATE.HURT || f.state === STATE.BLOCKSTUN || f.airborne) {
      f.x += f.vx * dt;
      if (!f.airborne) f.vx *= PHYSICS.friction;
    } else if (f.state === STATE.DASH) {
      f.x += f.vx * dt;
    } else if (!isBusy(f)) {
      f.x += f.vx * dt;
    }
    f.x = Math.min(ARENA.rightWall, Math.max(ARENA.leftWall, f.x));

    // Always face the opponent while free to act.
    if (!isBusy(f)) f.facing = foe.x >= f.x ? 1 : -1;
  }

  function pickMove(f, cmd) {
    if (f.airborne) return cmd.press === 1 ? MOVES.airKick : null;
    if (cmd.press === 1) return f.crouching ? MOVES.upper : MOVES.jab;
    if (cmd.press === 2) return f.crouching ? MOVES.sweep : MOVES.heavy;
    if (cmd.press === 4) return f.meter >= (MOVES.bolt.meterCost || 0) ? MOVES.bolt : null;
    return null;
  }

  function separate() {
    const [a, b] = fighters;
    const gap = b.x - a.x;
    const min = PHYSICS.pushApart;
    if (Math.abs(gap) < min && a.y < 60 && b.y < 60) {
      const push = (min - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x -= dir * push;
      b.x += dir * push;
      a.x = Math.min(ARENA.rightWall, Math.max(ARENA.leftWall, a.x));
      b.x = Math.min(ARENA.rightWall, Math.max(ARENA.leftWall, b.x));
    }
  }

  function stepBolts(dt) {
    let events = 0;
    for (let i = bolts.length - 1; i >= 0; i -= 1) {
      const bolt = bolts[i];
      bolt.x += bolt.vx * dt;
      bolt.life -= dt;
      const defender = fighters[1 - bolt.owner];
      const box = { x: bolt.x - 16, y: bolt.y - 14, w: 32, h: 28 };
      if (boxesOverlap(box, hurtbox(defender))) {
        events |= applyHit(fighters[bolt.owner], defender, bolt.move, bolt.x, bolt.y);
        bolts.splice(i, 1);
      } else if (bolt.life <= 0 || bolt.x < 0 || bolt.x > ARENA.width) {
        bolts.splice(i, 1);
      }
    }
    return events;
  }

  function stepSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy -= 900 * dt;
    }
  }

  function endRound(winnerIndex, byTime) {
    state.roundWinner = winnerIndex;
    fighters[winnerIndex].wins += 1;
    const loser = fighters[1 - winnerIndex];
    if (!byTime) loser.state = STATE.KO;
    fighters[winnerIndex].state = STATE.WIN;
    state.phase = PHASE.KO;
    state.phaseTime = 0;
    state.hitstop = Math.max(state.hitstop, FEEL.hitstopKo);
    state.shake = Math.max(state.shake, FEEL.shakeKo);
    state.announcement = byTime ? 'TIME!' : 'K.O.!';
    if (fighters[winnerIndex].wins >= MATCH.roundsToWin) state.winner = winnerIndex;
  }

  /** One fixed step from two command sets. Returns EVENT flags. */
  function step(dt, cmdA, cmdB) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 40 * dt);

    // Hitstop: the whole arena holds its breath for a few frames.
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      stepSparks(dt * 0.25);
      return events;
    }

    const scale = state.phase === PHASE.KO ? FEEL.koSlowmo : 1;
    const sdt = dt * scale;
    state.phaseTime += dt;

    if (state.phase === PHASE.INTRO) {
      if (state.phaseTime >= MATCH.announceSeconds) {
        state.phase = PHASE.FIGHT;
        state.phaseTime = 0;
        state.announcement = 'FIGHT!';
        events |= EVENT.ROUND;
      }
      stepSparks(sdt);
      return events;
    }

    if (state.phase === PHASE.FIGHT) {
      state.timer -= dt;
      stepFighter(fighters[0], fighters[1], cmdA, sdt);
      stepFighter(fighters[1], fighters[0], cmdB, sdt);
      separate();
      events |= checkStrike(fighters[0], fighters[1]);
      events |= checkStrike(fighters[1], fighters[0]);
      if (state.boltFired) { events |= EVENT.BOLT; state.boltFired = false; }
      events |= stepBolts(sdt);
      stepSparks(sdt);

      const [a, b] = fighters;
      if (a.health <= 0 || b.health <= 0) {
        endRound(a.health <= 0 ? 1 : 0, false);
        events |= EVENT.KO;
        if (state.winner >= 0) events |= EVENT.MATCH;
      } else if (state.timer <= 0) {
        endRound(a.health >= b.health ? 0 : 1, true);
        events |= EVENT.TIMEUP;
        if (state.winner >= 0) events |= EVENT.MATCH;
      }
      return events;
    }

    if (state.phase === PHASE.KO) {
      stepFighter(fighters[0], fighters[1], cmdA, sdt);
      stepFighter(fighters[1], fighters[0], cmdB, sdt);
      stepSparks(sdt);
      if (state.phaseTime >= MATCH.koSeconds) {
        if (state.winner >= 0) {
          state.phase = PHASE.MATCHOVER;
          state.phaseTime = 0;
          state.announcement = `${fighters[state.winner].def.name} WINS!`;
        } else {
          state.round += 1;
          startRound();
        }
      }
      return events;
    }

    stepSparks(sdt);
    return events;
  }

  resetMatch();
  return { state, step, resetMatch, startRound };
}

export { STATE };
