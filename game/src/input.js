// Keyboard and mouse input for two local players. Held keys give movement;
// attack presses are buffered with a timestamp so a press a few frames early
// still comes out when the fighter is free (the buffer window lives in
// config.js). Double-tapping toward or away dashes. Player 1 uses WASD +
// F/G/H; player 2 uses the arrows + K/L/;. Mouse clicks drive the menus.

import { FEEL } from './config.js';

export const PRESS = { LIGHT: 1, HEAVY: 2, SPECIAL: 4, BLOCK: 8, CONFIRM: 16, PAUSE: 32 };

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH', block: 'KeyR',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  light: 'KeyK', heavy: 'KeyL', special: 'Semicolon', block: 'ShiftRight',
};

function makePad(keys) {
  return {
    keys,
    left: false, right: false, up: false, down: false, blockHeld: false,
    buffer: [],            // [{press, at}] attack presses awaiting their moment
    lastTapDir: 0, lastTapAt: -10, dashDir: 0,
  };
}

export function createInput(canvas) {
  const pads = [makePad(P1_KEYS), makePad(P2_KEYS)];
  let system = 0;          // PRESS.CONFIRM / PRESS.PAUSE flags
  let click = null;        // last mouse click {x, y} in arena coordinates
  let now = 0;

  function padFor(code) {
    for (const pad of pads) {
      const k = pad.keys;
      if (code === k.left) return { pad, field: 'left' };
      if (code === k.right) return { pad, field: 'right' };
      if (code === k.up) return { pad, field: 'up' };
      if (code === k.down) return { pad, field: 'down' };
      if (code === k.block) return { pad, field: 'blockHeld' };
      if (code === k.light) return { pad, press: PRESS.LIGHT };
      if (code === k.heavy) return { pad, press: PRESS.HEAVY };
      if (code === k.special) return { pad, press: PRESS.SPECIAL };
    }
    return null;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' || event.code === 'Space') {
      if (!event.repeat) system |= PRESS.CONFIRM;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) system |= PRESS.PAUSE;
      event.preventDefault();
      return;
    }
    const hit = padFor(event.code);
    if (!hit) return;
    event.preventDefault();
    if (hit.field) {
      if (!hit.pad[hit.field] && (hit.field === 'left' || hit.field === 'right')) {
        const dir = hit.field === 'right' ? 1 : -1;
        if (hit.pad.lastTapDir === dir && now - hit.pad.lastTapAt < 0.28) hit.pad.dashDir = dir;
        hit.pad.lastTapDir = dir;
        hit.pad.lastTapAt = now;
      }
      hit.pad[hit.field] = true;
    } else if (!event.repeat) {
      hit.pad.buffer.push({ press: hit.press, at: now });
    }
  });

  window.addEventListener('keyup', (event) => {
    const hit = padFor(event.code);
    if (hit && hit.field) hit.pad[hit.field] = false;
  });

  // A key released while the tab is hidden never sends keyup: let go of all.
  window.addEventListener('blur', () => {
    for (const pad of pads) {
      pad.left = pad.right = pad.up = pad.down = pad.blockHeld = false;
      pad.buffer.length = 0;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
    system |= PRESS.CONFIRM;
  });

  return {
    pads,
    /** Advance the input clock (called once per simulation step). */
    tick(dt) {
      now += dt;
      for (const pad of pads) {
        while (pad.buffer.length > 0 && now - pad.buffer[0].at > FEEL.bufferSeconds) pad.buffer.shift();
      }
    },
    /** The oldest buffered press for a pad, consumed; 0 when none. */
    takePress(pad) {
      return pad.buffer.length > 0 ? pad.buffer.shift().press : 0;
    },
    /** A queued dash direction for a pad, consumed; 0 when none. */
    takeDash(pad) {
      const d = pad.dashDir;
      pad.dashDir = 0;
      return d;
    },
    /** One-shot system presses (confirm / pause) since the last call. */
    takeSystem() {
      const s = system;
      system = 0;
      return s;
    },
    /** The last mouse click in arena coordinates, consumed; null when none. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** Movement direction for a pad: -1, 0 or 1. */
    direction(pad) {
      return (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    },
  };
}

/** An empty command set, the shape the world consumes each step. */
export function emptyCommand() {
  return { dir: 0, jump: false, crouch: false, block: false, press: 0, dash: 0 };
}
