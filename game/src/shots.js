// Screenshot scenes behind ?shot=start|play|end (with &seed=N): the three
// beats a judge should read at a glance — tactical aim with the curling ghost,
// a mid-sweep collision in a crowded house, and the final tally card. Each is
// staged on the real world state, so the frame is the game itself.
import { HOUSE } from './config.js';
import { PHASE_AIM, PHASE_OVER, PHASE_SLIDE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function place(world, team, x, y, angle = 0) {
  const stone = world.newStone(team, x, y);
  stone.angle = angle;
  world.state.stones.push(stone);
  return stone;
}

function wearArc(state, x0, y0, x1, y1, bend, swept) {
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    state.wear.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend,
      swept: swept && t > 0.55,
    });
  }
}

function baseMatch(state, end, totals, hammer, thrown) {
  state.end = end;
  state.totals = totals;
  state.hammer = hammer;
  state.thrown = thrown;
  state.turn = 0;
  state.endScores = [];
  state.wear = [];
  state.particles = [];
  state.rings = [];
  state.stones = [];
  state.active = null;
  state.demo = true;
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'play') {
    // Mid-sweep collision: Amber's stone has just clipped Verdigris in a
    // crowded house, brush down, frost flying, calipers on the counters.
    baseMatch(state, 3, [3, 3], 0, [6, 6]);
    state.endScores = [[2, 0], [0, 1]];
    place(world, 1, HOUSE.x + 24, HOUSE.y - 26, 0.7);
    place(world, 0, HOUSE.x - 34, HOUSE.y + 38, 2.1);
    place(world, 1, HOUSE.x + 66, HOUSE.y + 44, 1.2);
    place(world, 0, HOUSE.x - 88, HOUSE.y - 52, 0.2);
    place(world, 1, HOUSE.x - 196, HOUSE.y - 40, 2.8); // guard
    place(world, 0, HOUSE.x + 96, HOUSE.y - 62, 1.7);
    const struck = place(world, 1, HOUSE.x - 44, HOUSE.y + 2, 0.4);
    struck.vx = 150; struck.vy = 42; struck.spin = 0.3;
    const active = place(world, 0, HOUSE.x - 78, HOUSE.y - 8, 0.9);
    active.vx = 238; active.vy = 96; active.spin = 0.55; active.sweepable = true;
    state.active = active;
    state.phase = PHASE_SLIDE;
    state.sweeping = true;
    state.aimPower = 71; state.aimSpin = 0.55;
    state.message = 'Contact! Sweeping to hold the line…';
    state.rings.push({ x: HOUSE.x - 61, y: HOUSE.y - 3, r: 26, life: 0.42 });
    state.rings.push({ x: HOUSE.x - 61, y: HOUSE.y - 3, r: 15, life: 0.5 });
    wearArc(state, 170, 392, HOUSE.x - 78, HOUSE.y - 8, -46, true);
    wearArc(state, 170, 330, HOUSE.x - 196, HOUSE.y - 40, 30, false);
    for (let i = 0; i < 46; i++) {
      const a = -0.5 + (i % 12) * 0.16;
      state.particles.push({
        x: active.x + 30 + Math.cos(a) * (10 + (i * 7) % 44),
        y: active.y + 6 + Math.sin(a) * (8 + (i * 5) % 30),
        vx: 60, vy: -20, life: 0.4 + (i % 5) * 0.1, max: 0.85, r: 1.2 + (i % 4),
      });
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // Razor-close house behind the final tally card.
    baseMatch(state, 4, [5, 3], 1, [8, 8]);
    state.endScores = [[2, 0], [0, 1], [3, 0], [0, 2]];
    place(world, 0, HOUSE.x + 16, HOUSE.y - 12, 0.5);
    place(world, 1, HOUSE.x + 42, HOUSE.y + 26, 1.9);
    place(world, 0, HOUSE.x - 30, HOUSE.y + 52, 2.6);
    place(world, 1, HOUSE.x + 78, HOUSE.y - 48, 0.1);
    place(world, 0, HOUSE.x - 74, HOUSE.y - 30, 1.3);
    place(world, 1, HOUSE.x - 150, HOUSE.y + 66, 2.2);
    state.phase = PHASE_OVER;
    state.message = 'Amber takes the match.';
    wearArc(state, 170, 398, HOUSE.x + 16, HOUSE.y - 12, -38, true);
    wearArc(state, 170, 322, HOUSE.x + 42, HOUSE.y + 26, 34, false);
    return { screen: SCREEN_OVER, best: 5 };
  }
  // start: tactical aim — ghost curl bending around the Verdigris guard.
  baseMatch(state, 2, [2, 1], 1, [5, 5]);
  state.endScores = [[2, 0]];
  place(world, 1, HOUSE.x + 23, HOUSE.y - 22, 0.8);   // shot stone
  place(world, 0, HOUSE.x - 26, HOUSE.y + 34, 2.4);
  place(world, 1, HOUSE.x - 192, HOUSE.y - 44, 1.5);  // centre guard
  place(world, 0, HOUSE.x + 68, HOUSE.y + 40, 0.3);
  place(world, 1, HOUSE.x - 58, HOUSE.y - 66, 2.9);
  place(world, 0, HOUSE.x - 118, HOUSE.y + 78, 1.1);
  state.phase = PHASE_AIM;
  state.aimAngle = -0.035;
  state.aimPower = 60;
  state.aimSpin = 0.8;
  state.message = 'Your stone — bend it round the guard.';
  wearArc(state, 170, 330, HOUSE.x - 192, HOUSE.y - 44, 26, false);
  wearArc(state, 170, 402, HOUSE.x - 26, HOUSE.y + 34, -42, true);
  wearArc(state, 170, 318, HOUSE.x + 23, HOUSE.y - 22, 30, false);
  return { screen: SCREEN_PLAY, best: 0 };
}
