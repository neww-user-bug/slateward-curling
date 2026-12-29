// Slateward rules and physics, with no drawing and no browser in it: the curl
// integrator (friction + spin curl + sweep), the elastic stone collision solver,
// the 4-end match (hammer, real curling scoring), and the AI shot evaluator,
// which simulates candidate draws, guards and takeouts and picks the best.
// step() advances one fixed step and returns event flags for sound and status.
import { BACK_X, ENDS, HACK, HOG_X, HOUSE, PHYSICS, SHEET, STONE_R, STONES_PER_END } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_AIM = 'aim';
export const PHASE_SLIDE = 'slide';
export const PHASE_AI = 'ai';
export const PHASE_END = 'end';
export const PHASE_OVER = 'over';

export const EVENT_RELEASE = 1;
export const EVENT_CLICK = 2;
export const EVENT_SCORE = 4;
export const EVENT_OVER = 8;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const distToButton = (s) => Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
export const speedForPower = (power) =>
  PHYSICS.minSpeed + (clamp(power, 0, 100) / 100) * (PHYSICS.maxSpeed - PHYSICS.minSpeed);

/** One physics step over a list of stones. Returns the hardest impact speed, or 0. */
export function integrate(stones, dt, sweeping) {
  let impact = 0;
  for (const s of stones) {
    if (!s.live) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed <= 0) continue;
    const swept = sweeping && s.sweepable;
    const drag = PHYSICS.friction * (swept ? PHYSICS.sweepFriction : 1);
    // Curl: spin bends the path sideways, more strongly as the stone slows —
    // the late break that makes a draw swing around a guard.
    const bend = s.spin * PHYSICS.curl * (0.3 + 0.7 * clamp(1 - speed / PHYSICS.maxSpeed, 0, 1))
      * (swept ? PHYSICS.sweepCurl : 1);
    const ux = s.vx / speed, uy = s.vy / speed;
    s.vx += (-uy * bend - ux * drag) * dt;
    s.vy += (ux * bend - uy * drag) * dt;
    const next = Math.hypot(s.vx, s.vy);
    if (next < PHYSICS.stopSpeed && speed < PHYSICS.stopSpeed + drag * dt) { s.vx = 0; s.vy = 0; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * (0.6 + speed / 260);
    // Out of play: through the back line, or off either side of the sheet.
    if (s.x - STONE_R > BACK_X || s.y < SHEET.y - 6 || s.y > SHEET.y + SHEET.height + 6 || s.x < SHEET.x - 30) {
      s.live = false; s.vx = 0; s.vy = 0; s.out = true;
    }
  }
  // Elastic collisions, equal mass: exchange the normal velocity components.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + PHYSICS.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the striker's spin.
      b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
      a.spin *= 0.7;
      if (rel > impact) { impact = rel; a.hitX = (a.x + b.x) / 2; a.hitY = (a.y + b.y) / 2; }
    }
  }
  return impact;
}

/** Real curling scoring: only the team closest to the button scores, one per
 *  stone of theirs inside the house and nearer than the opponents' best. */
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => s.live && distToButton(s) <= HOUSE.r + STONE_R)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const team = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

function cloneStones(stones) {
  return stones.filter((s) => s.live).map((s) => ({ ...s, vx: 0, vy: 0, sweepable: false }));
}

/** Simulate a delivery on a clone; used by the ghost preview and the AI. */
export function simulate(stones, team, angle, power, spin, wantPath) {
  const sim = cloneStones(stones);
  const speed = speedForPower(power);
  const shot = {
    team, x: HACK.x, y: HACK.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    spin, angle: 0, live: true, out: false, sweepable: false,
  };
  sim.push(shot);
  const path = wantPath ? [{ x: shot.x, y: shot.y }] : null;
  let touched = false;
  for (let t = 0; t < 11; t += 1 / 30) {
    const before = sim.map((s) => s.vx !== 0 || s.vy !== 0);
    if (integrate(sim, 1 / 30, false) > 12) touched = true;
    if (path && Math.round(t * 30) % 3 === 0) path.push({ x: shot.x, y: shot.y });
    if (!sim.some((s, i) => s.live && (s.vx !== 0 || s.vy !== 0) && before[i] !== undefined)) break;
    if (sim.every((s) => !s.live || (s.vx === 0 && s.vy === 0))) break;
  }
  if (shot.live && shot.x + STONE_R < HOG_X) shot.live = false;
  return { stones: sim, shot, path, touched };
}

export function createWorld(random) {
  const state = {
    phase: PHASE_TITLE, end: 1, hammer: 1, turn: 0, thrown: [0, 0],
    totals: [0, 0], endScores: [], stones: [], active: null,
    aimAngle: 0, aimPower: 58, aimSpin: 0.55, sweeping: false,
    aiTimer: 0, aiPlan: null, message: '', lastScore: null, time: 0,
    particles: [], rings: [], wear: [], shake: 0, muted: false, demo: false,
  };

  function newStone(team, x, y) {
    const grain = [];
    for (let i = 0; i < 26; i++) grain.push({ a: random() * 6.283, r: Math.sqrt(random()) * 0.82, s: 0.6 + random() * 1.5 });
    return { team, x, y, vx: 0, vy: 0, spin: 0, angle: random() * 6.283, live: true, out: false, sweepable: false, grain, hitX: 0, hitY: 0 };
  }

  function startEnd() {
    state.stones = [];
    state.active = null;
    state.thrown = [0, 0];
    state.turn = 1 - state.hammer; // hammer throws last, so the other team leads
    state.lastScore = null;
    beginTurn();
  }

  function beginTurn() {
    state.sweeping = false;
    if (state.turn === 0) {
      state.phase = PHASE_AIM;
      state.aimAngle = Math.atan2(HOUSE.y - HACK.y, HOUSE.x - HACK.x);
      state.aimPower = 58;
      state.aimSpin = state.thrown[0] % 2 ? -0.55 : 0.55;
      state.message = 'Your stone — aim with the mouse, release with a click.';
    } else {
      state.phase = PHASE_AI;
      state.aiTimer = 1.15;
      state.aiPlan = planAiShot();
      state.aimAngle = state.aiPlan.angle;
      state.aimPower = state.aiPlan.power;
      state.aimSpin = state.aiPlan.spin;
      state.message = state.aiPlan.label;
    }
  }

  function deliver(team, angle, power, spin) {
    const speed = speedForPower(power);
    const stone = newStone(team, HACK.x, HACK.y);
    stone.vx = Math.cos(angle) * speed;
    stone.vy = Math.sin(angle) * speed;
    stone.spin = spin;
    stone.sweepable = team === 0;
    state.stones.push(stone);
    state.active = stone;
    state.thrown[team] += 1;
    state.phase = PHASE_SLIDE;
    state.message = team === 0 ? 'Away — hold Space or the mouse to sweep it home.' : 'Verdigris delivers…';
    return EVENT_RELEASE;
  }

  /** The AI evaluator: try draws, guards and takeouts on cloned sheets and
   *  keep whichever leaves Verdigris counting, then add a human wobble. */
  function planAiShot() {
    const mine = state.thrown[1], last = mine === STONES_PER_END - 1;
    const candidates = [];
    const aimAt = (x, y) => Math.atan2(y - HACK.y, x - HACK.x);
    const drawPower = (x) => {
      const v = Math.sqrt(2 * PHYSICS.friction * Math.max(60, x - HACK.x));
      return clamp(((v - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed)) * 100, 5, 100);
    };
    for (const spin of [-0.8, -0.45, 0.45, 0.8])
      for (const dy of [-64, -34, 0, 34, 64])
        for (const dp of [-4, 0, 4])
          candidates.push({ kind: 'draw', angle: aimAt(HOUSE.x - 26, HOUSE.y + dy) - spin * 0.045, power: drawPower(HOUSE.x) + dp, spin });
    for (const spin of [-0.5, 0.5])
      for (const dy of [-46, 0, 46])
        candidates.push({ kind: 'guard', angle: aimAt(HOUSE.x - 205, HOUSE.y + dy) - spin * 0.03, power: drawPower(HOUSE.x - 205), spin });
    for (const s of state.stones) {
      if (!s.live || s.team !== 0) continue;
      for (const spin of [-0.35, 0.35])
        for (const dp of [16, 26, 38])
          candidates.push({ kind: 'takeout', angle: aimAt(s.x, s.y) - spin * 0.02, power: drawPower(s.x) + dp, spin });
    }
    let best = null;
    for (const c of candidates) {
      const { stones, shot } = simulate(state.stones, 1, c.angle, c.power, c.spin, false);
      const scored = scoreEnd(stones);
      let value = 0;
      if (scored.team === 1) value += 120 + scored.points * 46;
      else if (scored.team === 0) value -= 120 + scored.points * 46;
      const myBest = Math.min(400, ...stones.filter((s) => s.live && s.team === 1).map(distToButton));
      const theirBest = Math.min(400, ...stones.filter((s) => s.live && s.team === 0).map(distToButton));
      value += (theirBest - myBest) * 0.55;
      if (shot.live && distToButton(shot) <= HOUSE.r) value += 16;
      if (c.kind === 'guard' && shot.live && shot.x > HOG_X && distToButton(shot) > HOUSE.r) value += last ? -8 : 13;
      if (c.kind === 'takeout' && scored.team !== 0) value += 10;
      value += random() * 7; // appetite varies; stops the AI being a metronome
      if (!best || value > best.value) best = { ...c, value };
    }
    best.angle += (random() - 0.5) * 0.015;
    best.power = clamp(best.power + (random() - 0.5) * 3.8, 5, 100);
    best.label = best.kind === 'takeout' ? 'Verdigris eyes the takeout…'
      : best.kind === 'guard' ? 'Verdigris lays a guard…' : 'Verdigris draws to the house…';
    return best;
  }

  function settleShot() {
    const stone = state.active;
    if (stone && stone.live && stone.x + STONE_R < HOG_X) {
      stone.live = false; stone.out = true;
      state.message = 'Short of the hog line — stone removed.';
    }
    state.active = null;
    state.sweeping = false;
    if (state.thrown[0] >= STONES_PER_END && state.thrown[1] >= STONES_PER_END) return finishEnd();
    state.turn = 1 - state.turn;
    beginTurn();
    return 0;
  }

  function finishEnd() {
    const scored = scoreEnd(state.stones);
    state.lastScore = scored;
    const row = [0, 0];
    if (scored.team >= 0) {
      row[scored.team] = scored.points;
      state.totals[scored.team] += scored.points;
      state.hammer = 1 - scored.team; // scoring hands the hammer over
    } // a blank end keeps the hammer where it is
    state.endScores.push(row);
    if (state.end >= ENDS) {
      state.phase = PHASE_OVER;
      state.message = state.totals[0] === state.totals[1] ? 'Honours even at the foundry.'
        : state.totals[0] > state.totals[1] ? 'Amber takes the match.' : 'Verdigris takes the match.';
      return EVENT_OVER | EVENT_SCORE;
    }
    state.phase = PHASE_END;
    state.message = scored.team < 0 ? `End ${state.end} blanked — hammer stays.`
      : `End ${state.end}: ${scored.points} to ${scored.team === 0 ? 'Amber' : 'Verdigris'}.`;
    return EVENT_SCORE;
  }

  function spawnFrost(stone, dt) {
    for (let i = 0; i < 3; i++) {
      if (state.particles.length > 240) state.particles.shift();
      const a = Math.atan2(stone.vy, stone.vx) + (random() - 0.5) * 1.5;
      state.particles.push({
        x: stone.x + Math.cos(a) * STONE_R, y: stone.y + Math.sin(a) * STONE_R,
        vx: Math.cos(a) * (30 + random() * 70), vy: Math.sin(a) * (30 + random() * 70) - 14,
        life: 0.45 + random() * 0.4, max: 0.85, r: 1 + random() * 2.4,
      });
    }
    void dt;
  }

  /** Advance one fixed step. `input` carries aim/sweep intent from main. */
  function step(dt, input) {
    let events = 0;
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 3);
    for (const p of state.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const r of state.rings) { r.r += dt * 130; r.life -= dt; }
    state.rings = state.rings.filter((r) => r.life > 0);

    if (state.phase === PHASE_AI) {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) events |= deliver(1, state.aiPlan.angle, state.aiPlan.power, state.aiPlan.spin);
      return events;
    }
    if (state.phase !== PHASE_SLIDE) return events;

    state.sweeping = !!(input && input.sweep && state.active && state.active.team === 0);
    const movingBefore = state.stones.some((s) => s.live && (s.vx !== 0 || s.vy !== 0));
    const impact = integrate(state.stones, dt, state.sweeping);
    if (impact > 26) {
      events |= EVENT_CLICK;
      state.shake = Math.min(1, impact / 320);
      const hit = state.stones.find((s) => s.hitX);
      if (hit) { state.rings.push({ x: hit.hitX, y: hit.hitY, r: 8, life: 0.5 }); hit.hitX = 0; }
    }
    const active = state.active;
    if (active && active.live && (active.vx !== 0 || active.vy !== 0)) {
      const lastWear = state.wear[state.wear.length - 1];
      if (!lastWear || Math.hypot(active.x - lastWear.x, active.y - lastWear.y) > 8) {
        if (state.wear.length > 2600) state.wear.splice(0, 300);
        state.wear.push({ x: active.x, y: active.y, swept: state.sweeping });
      }
      if (state.sweeping) spawnFrost(active, dt);
    }
    const stillMoving = state.stones.some((s) => s.live && (s.vx !== 0 || s.vy !== 0));
    if (movingBefore && !stillMoving) events |= settleShot();
    return events;
  }

  function reset() {
    state.end = 1; state.hammer = 1; state.totals = [0, 0]; state.endScores = [];
    state.wear = []; state.particles = []; state.rings = []; state.demo = false;
    startEnd();
  }

  function nextEnd() {
    if (state.phase !== PHASE_END) return;
    state.end += 1;
    startEnd();
  }

  return {
    state, step, reset, nextEnd, newStone,
    release() {
      if (state.phase !== PHASE_AIM) return 0;
      return deliver(0, state.aimAngle, state.aimPower, state.aimSpin);
    },
    predict() {
      return simulate(state.stones, state.turn, state.aimAngle, state.aimPower, state.aimSpin, true);
    },
    nearest(team) {
      let best = null;
      for (const s of state.stones) {
        if (!s.live || s.team !== team) continue;
        if (!best || distToButton(s) < distToButton(best)) best = s;
      }
      return best;
    },
  };
}
