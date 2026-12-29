// Keyboard and pointer input. Held keys are read every frame (spin, weight,
// sweep); one-shot presses (confirm, pause, mute, restart) queue as bit flags
// so a press between frames is never lost. Pointer position is reported in
// the 1280x720 logical field, letterbox and all.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_RELEASE = 16;

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  const pointer = { x: FIELD.width * 0.72, y: FIELD.height / 2, down: false, seen: false };
  let wheel = 0;

  function toLogical(event) {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    pointer.x = (event.clientX - rect.left - ox) / scale;
    pointer.y = (event.clientY - rect.top - oy) / scale;
    pointer.seen = true;
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    held.add(event.code);
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'Enter') actions |= ACTION_RELEASE;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => { held.clear(); pointer.down = false; });

  target.addEventListener('pointermove', toLogical);
  target.addEventListener('pointerdown', (event) => {
    toLogical(event);
    pointer.down = true;
    actions |= ACTION_CONFIRM | ACTION_RELEASE;
  });
  window.addEventListener('pointerup', () => { pointer.down = false; });
  target.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheel += event.deltaY < 0 ? 1 : -1;
  }, { passive: false });

  return {
    pointer,
    held: (code) => held.has(code),
    sweepHeld: () => held.has('Space') || pointer.down,
    takeWheel() { const w = wheel; wheel = 0; return w; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
