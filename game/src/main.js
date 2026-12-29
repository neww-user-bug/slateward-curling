// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens: title
// (over a staged sheet), play, paused, and the tally at the end of 4 ends.
//
// ?seed=N fixes the granite and the AI's wobble. ?shot=start|play|end (with
// &seed=N) stages that scene, paints it twice and sets window.__shotReady.
import { HACK, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_CLICK, EVENT_OVER, EVENT_RELEASE, EVENT_SCORE,
  PHASE_AIM, PHASE_END, PHASE_OVER, PHASE_SLIDE, PHASE_TITLE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let announced = '';

  // Attract sheet behind the title: a staged end, ghost and all.
  stageShot('start', world);
  world.state.phase = PHASE_TITLE;
  world.state.message = 'Four ends on foundry slate.';

  function announce(message) {
    if (message && message !== announced) {
      announced = message;
      status.textContent = message;
    }
  }

  function startMatch() {
    world.reset();
    screen = SCREEN_PLAY;
    sound.unlock();
    sound.ui();
    announce('Match started. End 1. Amber to throw, Verdigris holds the hammer.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (!actions) return;
    sound.unlock();
    const phase = world.state.phase;
    if (actions & ACTION_MUTE) {
      world.state.muted = !world.state.muted;
      sound.setMuted(world.state.muted);
      announce(world.state.muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) { startMatch(); return; }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY && phase !== PHASE_OVER) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (screen === SCREEN_PAUSED && actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || phase === PHASE_OVER) startMatch();
      else if (phase === PHASE_AIM) {
        const events = world.release();
        if (events & EVENT_RELEASE) sound.release();
      } else if (phase === PHASE_END) {
        world.nextEnd();
        sound.ui();
      }
    }
  }

  function updateAim(dt) {
    const state = world.state;
    if (state.phase !== PHASE_AIM) return;
    if (input.pointer.seen) {
      const angle = Math.atan2(input.pointer.y - HACK.y, input.pointer.x - HACK.x);
      state.aimAngle = Math.min(0.34, Math.max(-0.34, angle));
    }
    if (input.held('ArrowLeft')) state.aimAngle = Math.max(-0.34, state.aimAngle - dt * 0.35);
    if (input.held('ArrowRight')) state.aimAngle = Math.min(0.34, state.aimAngle + dt * 0.35);
    if (input.held('KeyA')) state.aimSpin = Math.max(-1, state.aimSpin - dt * 1.5);
    if (input.held('KeyD')) state.aimSpin = Math.min(1, state.aimSpin + dt * 1.5);
    if (input.held('KeyW') || input.held('ArrowUp')) state.aimPower = Math.min(100, state.aimPower + dt * 42);
    if (input.held('KeyS') || input.held('ArrowDown')) state.aimPower = Math.max(0, state.aimPower - dt * 42);
    const wheel = input.takeWheel();
    if (wheel) state.aimPower = Math.min(100, Math.max(0, state.aimPower + wheel * 2.5));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      updateAim(Math.min(accumulator, MAX_FRAME));
      while (accumulator >= STEP) {
        const events = world.step(STEP, { sweep: input.sweepHeld() });
        if (events & EVENT_RELEASE) sound.release();
        if (events & EVENT_CLICK) sound.click(Math.min(1, world.state.shake + 0.35));
        if (events & EVENT_SCORE) sound.score();
        if (events & EVENT_OVER) announce(world.state.message);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const state = world.state;
    const active = state.active;
    const speed = active && state.phase === PHASE_SLIDE ? Math.hypot(active.vx, active.vy) / 565 : 0;
    sound.levels(screen === SCREEN_PLAY ? speed : 0, state.sweeping && screen === SCREEN_PLAY);
    announce(state.message);
    renderer.draw(state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && world.state.phase === PHASE_SLIDE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Slateward. Foundry curling. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
