// Drawing only: match state and the current screen in, pixels out. The
// 1280x720 arena is scaled to fit the window and centred. Fighters are
// articulated figures drawn from the proportions in fighters.js, posed by
// their state and current move, so a jab, a roundhouse and a sweep each
// read at a glance. Health bars show a pale "ghost" of recent damage.

import { ARENA, FONT, MATCH, PALETTE, TITLE_FONT } from './config.js';
import { STATE } from './fighters.js';
import { MOVE_LIST_LINES, movePhase, strikeBox } from './moves.js';

export const SCREEN = { TITLE: 'title', FIGHT: 'fight', PAUSED: 'paused', OVER: 'over' };

function buildingSeed(i) {
  let t = (i * 2654435761) >>> 0;
  t = Math.imul(t ^ (t >>> 13), 0x5bd1e995);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / ARENA.width, canvas.height / ARENA.height);
    view.x = (canvas.width - ARENA.width * view.scale) / 2;
    view.y = (canvas.height - ARENA.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    ctx.font = bold ? `${size}px "Arial Black", ${FONT}` : `${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function titleText(value, x, y, size, color, align) {
    ctx.font = TITLE_FONT.replace('%s', String(size));
    ctx.fillStyle = color;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function drawSkyline(baseY, color, seedOffset, minH, maxH) {
    ctx.fillStyle = color;
    let x = -20;
    let i = seedOffset;
    while (x < ARENA.width + 20) {
      const w = 46 + buildingSeed(i) * 70;
      const h = minH + buildingSeed(i + 500) * (maxH - minH);
      ctx.fillRect(x, baseY - h, w, h);
      // Lit windows.
      ctx.fillStyle = 'rgba(255,214,140,0.5)';
      for (let wy = baseY - h + 12; wy < baseY - 14; wy += 18) {
        for (let wx = x + 8; wx < x + w - 8; wx += 14) {
          if (buildingSeed(Math.floor(wx * 3 + wy * 7)) > 0.62) ctx.fillRect(wx, wy, 5, 7);
        }
      }
      ctx.fillStyle = color;
      x += w + 6 + buildingSeed(i + 900) * 18;
      i += 1;
    }
  }

  function drawStage(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, ARENA.floorY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    // Low sun.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1010, 300, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,154,92,0.25)';
    ctx.beginPath();
    ctx.arc(1010, 300, 120, 0, Math.PI * 2);
    ctx.fill();
    drawSkyline(ARENA.floorY, PALETTE.skylineFar, 10, 120, 300);
    drawSkyline(ARENA.floorY, PALETTE.skylineNear, 300, 60, 190);
    // Rooftop.
    ctx.fillStyle = PALETTE.roof;
    ctx.fillRect(0, ARENA.floorY, ARENA.width, ARENA.height - ARENA.floorY);
    ctx.fillStyle = PALETTE.roofEdge;
    ctx.fillRect(0, ARENA.floorY, ARENA.width, 4);
    ctx.fillStyle = 'rgba(63,242,216,0.12)';
    for (let x = 40; x < ARENA.width; x += 90) ctx.fillRect(x, ARENA.floorY + 26, 46, 3);
    // Rain.
    ctx.strokeStyle = PALETTE.rain;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const rx = (buildingSeed(i * 31) * ARENA.width + time * 130) % ARENA.width;
      const ry = (buildingSeed(i * 57) * ARENA.height + time * 520) % ARENA.height;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3, ry + 13);
    }
    ctx.stroke();
  }

  function limb(x1, y1, x2, y2, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawFighter(f, time) {
    const b = f.def.body;
    const c = f.def.colors;
    const groundY = ARENA.floorY - f.y;
    const dir = f.facing;
    const flash = f.flash > 0;
    // A hit flash brightens toward the accent colour instead of pure white,
    // so each fighter keeps their identity even on the impact frame.
    const main = flash ? c.accent : c.main;
    const dark = flash ? c.main : c.dark;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, ARENA.floorY + 8, b.width * 0.85, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === STATE.KO) {
      // Lying flat, stars circling.
      limb(f.x - 60, groundY - 12, f.x + 40, groundY - 12, b.limbW + 3, dark);
      limb(f.x + 40, groundY - 12, f.x + 78, groundY - 26, b.limbW, main);
      ctx.fillStyle = c.skin;
      ctx.beginPath();
      ctx.arc(f.x + 88, groundY - 16, b.headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      for (let i = 0; i < 3; i += 1) {
        const a = time * 3 + (i * Math.PI * 2) / 3;
        ctx.fillRect(f.x + 88 + Math.cos(a) * 22 - 3, groundY - 38 + Math.sin(a) * 6 - 3, 6, 6);
      }
      return;
    }

    const crouch = f.crouching ? 0.68 : 1;
    const bob = f.state === STATE.IDLE ? Math.sin(time * 5 + (dir > 0 ? 0 : 2)) * 3 : 0;
    const hipY = groundY - b.height * 0.52 * crouch + bob;
    const shoulderY = groundY - b.height * 0.86 * crouch + bob;
    const headY = shoulderY - b.headR - 6;
    const walkPhase = f.state === STATE.WALK ? Math.sin(time * 11) * 16 : 0;
    const lean = f.state === STATE.HURT ? -dir * 10 : f.state === STATE.DASH ? dir * 8 : 0;

    // Legs.
    let frontFoot = { x: f.x + dir * 20 + walkPhase, y: groundY };
    let backFoot = { x: f.x - dir * 22 - walkPhase, y: groundY };
    if (f.airborne) {
      frontFoot = { x: f.x + dir * 26, y: groundY - 26 };
      backFoot = { x: f.x - dir * 14, y: groundY - 44 };
    }
    const pose = f.move ? f.move.pose : null;
    const phase = f.move ? movePhase(f.move, f.moveTime) : null;
    const extend = phase === 'active' ? 1 : phase === 'startup' ? 0.35 : 0.55;
    if (pose === 'kick') frontFoot = { x: f.x + dir * (30 + 62 * extend), y: hipY - 6 };
    if (pose === 'sweep') frontFoot = { x: f.x + dir * (26 + 58 * extend), y: groundY - 8 };
    if (pose === 'airKick') frontFoot = { x: f.x + dir * (30 + 54 * extend), y: groundY - 20 };
    limb(f.x, hipY, frontFoot.x, frontFoot.y, b.limbW, dark);
    limb(f.x, hipY, backFoot.x, backFoot.y, b.limbW, dark);
    // Shoes.
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(frontFoot.x, frontFoot.y - 4, 7, 0, Math.PI * 2);
    ctx.arc(backFoot.x, backFoot.y - 4, 7, 0, Math.PI * 2);
    ctx.fill();

    // Torso: a filled jacket shape, wider at the shoulders than the hips.
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(f.x + lean - b.shoulderW / 2, shoulderY);
    ctx.lineTo(f.x + lean + b.shoulderW / 2, shoulderY);
    ctx.lineTo(f.x + lean * 0.4 + b.hipW / 2, hipY + 8);
    ctx.lineTo(f.x + lean * 0.4 - b.hipW / 2, hipY + 8);
    ctx.closePath();
    ctx.fill();
    // Jacket stripe down the front.
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x + lean + dir * 4, shoulderY + 4);
    ctx.lineTo(f.x + lean * 0.4 + dir * 4, hipY + 4);
    ctx.stroke();
    // Belt.
    ctx.fillStyle = c.accent;
    ctx.fillRect(f.x - b.hipW / 2 + lean * 0.4, hipY - 6, b.hipW, 9);

    // Arms.
    let frontHand = { x: f.x + dir * 30, y: shoulderY + 34 };
    let backHand = { x: f.x - dir * 8, y: shoulderY + 40 };
    if (f.state === STATE.BLOCK || f.state === STATE.BLOCKSTUN) {
      frontHand = { x: f.x + dir * 26, y: shoulderY + 6 };
      backHand = { x: f.x + dir * 20, y: shoulderY + 30 };
    } else if (pose === 'jab') {
      frontHand = { x: f.x + dir * (26 + 44 * extend), y: shoulderY + 12 };
    } else if (pose === 'upper') {
      frontHand = { x: f.x + dir * 18, y: shoulderY - 44 * extend };
    } else if (pose === 'bolt') {
      frontHand = { x: f.x + dir * 40, y: shoulderY + 22 };
      backHand = { x: f.x + dir * 36, y: shoulderY + 30 };
    } else if (f.state === STATE.WIN) {
      frontHand = { x: f.x + dir * 12, y: shoulderY - 52 };
    } else if (f.state === STATE.HURT) {
      frontHand = { x: f.x - dir * 24, y: shoulderY + 18 };
      backHand = { x: f.x - dir * 30, y: shoulderY + 42 };
    }
    limb(f.x + lean, shoulderY, backHand.x, backHand.y, b.limbW - 1, dark);
    limb(f.x + lean, shoulderY, frontHand.x, frontHand.y, b.limbW - 1, main);
    // Gloves.
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(frontHand.x, frontHand.y, 8, 0, Math.PI * 2);
    ctx.arc(backHand.x, backHand.y, 8, 0, Math.PI * 2);
    ctx.fill();

    // Head and hair: a swept fringe, plus VEXA's side ponytail.
    ctx.fillStyle = flash ? '#ffffff' : c.skin;
    ctx.beginPath();
    ctx.arc(f.x + lean, headY, b.headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.arc(f.x + lean, headY - 2, b.headR + 1, Math.PI * 0.95, Math.PI * 2.02);
    ctx.lineTo(f.x + lean + b.headR * 0.4, headY - 4);
    ctx.closePath();
    ctx.fill();
    if (f.def.id === 'vexa') {
      ctx.strokeStyle = c.hair;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.x + lean - dir * b.headR * 0.7, headY - 6);
      ctx.quadraticCurveTo(
        f.x + lean - dir * (b.headR + 16), headY + 14,
        f.x + lean - dir * (b.headR + 8), headY + 34 + Math.sin(time * 6) * 3,
      );
      ctx.stroke();
    }
    // Headband tails, short and swept down behind the head.
    ctx.strokeStyle = main;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.x + lean - dir * b.headR, headY - 4);
    ctx.lineTo(f.x + lean - dir * (b.headR + 11), headY + 10 + Math.sin(time * 7) * 2);
    ctx.stroke();

    // Active strike glow: shows the move's reach while it can hit.
    if (f.move && phase === 'active' && f.move.kind === 'strike') {
      const box = strikeBox(f, f.move);
      ctx.fillStyle = 'rgba(255,243,176,0.18)';
      ctx.fillRect(box.x, ARENA.floorY - box.y - box.h, box.w, box.h);
    }
  }

  function drawBolts(bolts) {
    for (const bolt of bolts) {
      const y = ARENA.floorY - bolt.y;
      const color = bolt.owner === 0 ? PALETTE.boltP1 : PALETTE.boltP2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bolt.x, y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(bolt.x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color + '55';
      ctx.fillRect(bolt.vx > 0 ? bolt.x - 52 : bolt.x, y - 6, 52, 12);
    }
  }

  function drawSparks(sparks) {
    for (const s of sparks) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 3, ARENA.floorY - s.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
  }

  function healthBar(f, x, y, w, flip) {
    const frac = Math.max(0, f.health / MATCH.health);
    const ghost = Math.max(0, f.ghostHealth / MATCH.health);
    ctx.fillStyle = 'rgba(10,8,28,0.8)';
    ctx.fillRect(x - 3, y - 3, w + 6, 26);
    ctx.fillStyle = PALETTE.healthGhost;
    ctx.fillRect(flip ? x + w * (1 - ghost) : x, y, w * ghost, 20);
    ctx.fillStyle = frac > 0.3 ? PALETTE.healthFull : PALETTE.healthHurt;
    ctx.fillRect(flip ? x + w * (1 - frac) : x, y, w * frac, 20);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, 26);
    // Meter under the health bar.
    const mfrac = f.meter / MATCH.meterMax;
    ctx.fillStyle = 'rgba(10,8,28,0.8)';
    ctx.fillRect(x - 3, y + 28, w + 6, 12);
    ctx.fillStyle = PALETTE.meter;
    ctx.fillRect(flip ? x + w * (1 - mfrac) : x, y + 30, w * mfrac, 8);
  }

  function drawHud(state) {
    const [a, b] = state.fighters;
    healthBar(a, 36, 30, 480, false);
    healthBar(b, ARENA.width - 516, 30, 480, true);
    text(a.def.name, 36, 92, 24, PALETTE.p1Accent, 'left', true);
    text(b.def.name, ARENA.width - 36, 92, 24, PALETTE.p2Accent, 'right', true);
    // Round pips.
    for (let i = 0; i < MATCH.roundsToWin; i += 1) {
      ctx.fillStyle = i < a.wins ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(44 + i * 24, 108, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < b.wins ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(ARENA.width - 44 - i * 24, 108, 8, 0, Math.PI * 2); ctx.fill();
    }
    // Timer.
    const secs = Math.max(0, Math.ceil(state.timer));
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(ARENA.width / 2 - 52, 22, 104, 62);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(ARENA.width / 2 - 52, 22, 104, 62);
    titleText(String(secs), ARENA.width / 2, 70, 40, secs <= 10 ? PALETTE.healthHurt : PALETTE.text, 'center');
    text(`ROUND ${state.round}`, ARENA.width / 2, 108, 18, PALETTE.muted, 'center', true);
    // Controls hint, small, at the bottom.
    text('P1: A/D move · W jump · S crouch · F jab · G heavy · H bolt · R block', 24, ARENA.height - 14, 16, 'rgba(244,246,255,0.55)', 'left');
    text('P2: ←/→ · ↑ · ↓ · K · L · ; · Shift block', ARENA.width - 24, ARENA.height - 14, 16, 'rgba(244,246,255,0.55)', 'right');
  }

  function drawAnnouncement(state) {
    if (!state.announcement) return;
    const show = state.phase === 'intro' || state.phase === 'ko' ||
      (state.phase === 'fight' && state.phaseTime < 0.6) || state.phase === 'matchover';
    if (!show) return;
    const big = state.announcement === 'K.O.!' || state.announcement.endsWith('WINS!');
    titleText(state.announcement, ARENA.width / 2, 330, big ? 96 : 72, PALETTE.gold, 'center');
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(state, mode) {
    titleText('NEON CLASH', ARENA.width / 2, 150, 92, PALETTE.text, 'center');
    text('A two-player rooftop fighting game', ARENA.width / 2, 188, 26, PALETTE.muted, 'center');
    const [a, b] = state.fighters;
    text(`${a.def.name} — ${a.def.title}`, 330, 262, 26, PALETTE.p1Accent, 'center', true);
    text(a.def.style, 330, 292, 19, PALETTE.muted, 'center');
    text(`${b.def.name} — ${b.def.title}`, 950, 262, 26, PALETTE.p2Accent, 'center', true);
    text(b.def.style, 950, 292, 19, PALETTE.muted, 'center');
    titleText('VS', ARENA.width / 2, 300, 44, PALETTE.gold, 'center');
    panel(ARENA.width / 2 - 330, 330, 660, 210);
    text('MOVES — every strike has its own reach and recovery', ARENA.width / 2, 362, 20, PALETTE.text, 'center', true);
    MOVE_LIST_LINES.forEach((line, i) => {
      text(line, ARENA.width / 2, 392 + i * 19, 17, PALETTE.muted, 'center');
    });
    text(mode === 'cpu' ? 'Mode: 1 PLAYER vs CPU  (click or press Enter to fight)' : 'Mode: 2 PLAYERS, same keyboard  (click or press Enter to fight)',
      ARENA.width / 2, 574, 24, PALETTE.gold, 'center', true);
    text('Press 1 for CPU mode · 2 for two players · P pauses · Best of 3 rounds, 60 seconds each',
      ARENA.width / 2, 602, 18, PALETTE.muted, 'center');
  }

  function drawOver(state) {
    const winner = state.fighters[state.winner];
    panel(ARENA.width / 2 - 320, 210, 640, 240);
    titleText(`${winner.def.name} WINS!`, ARENA.width / 2, 300, 64, PALETTE.gold, 'center');
    text(`${winner.def.title} takes the rooftop.`, ARENA.width / 2, 344, 24, PALETTE.text, 'center');
    text(`Rounds: ${state.fighters[0].wins} — ${state.fighters[1].wins}`, ARENA.width / 2, 384, 22, PALETTE.muted, 'center');
    text('Press Enter or click for a rematch', ARENA.width / 2, 424, 22, PALETTE.gold, 'center', true);
  }

  function drawPaused() {
    panel(ARENA.width / 2 - 300, 220, 600, 220);
    titleText('PAUSED', ARENA.width / 2, 292, 56, PALETTE.text, 'center');
    text('Press P to resume · Enter restarts the match', ARENA.width / 2, 340, 22, PALETTE.muted, 'center');
    MOVE_LIST_LINES.slice(0, 4).forEach((line, i) => {
      text(line, ARENA.width / 2, 378 + i * 20, 17, PALETTE.muted, 'center');
    });
  }

  /** Paint one frame: stage, fighters, effects, HUD, then the screen panel. */
  function draw(state, screen, mode, time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0920';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawStage(time);
    drawFighter(state.fighters[0], time);
    drawFighter(state.fighters[1], time);
    drawBolts(state.bolts);
    drawSparks(state.sparks);
    if (screen === SCREEN.TITLE) {
      drawTitle(state, mode);
      return;
    }
    drawHud(state);
    drawAnnouncement(state);
    if (screen === SCREEN.PAUSED) drawPaused();
    else if (screen === SCREEN.OVER) drawOver(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
