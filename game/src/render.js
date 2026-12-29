// Drawing only: foundry slate, brass rails, tungsten pools, pebbled speckle,
// granite stones with distinct handles, brush and frost, calipers, ghost curl
// preview, editorial HUD and the tally card. State in, pixels out.
import { BACK_X, ENDS, FIELD, FONT, FONT_UI, HACK, HOG_X, HOUSE, PALETTE, SHEET, STONE_R, STONES_PER_END, TEAM } from './config.js';
import { PHASE_AI, PHASE_AIM, PHASE_END, PHASE_OVER, PHASE_SLIDE, PHASE_TITLE, scoreEnd } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Pebbled slate, baked once: thousands of seeded speckles and lamp sheen.
  const pebble = document.createElement('canvas');
  pebble.width = SHEET.width; pebble.height = SHEET.height;
  (function bakeSlate() {
    const c = pebble.getContext('2d');
    let seed = 987654321;
    const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) | 0; return ((seed >>> 9) & 0xffff) / 65536; };
    const grad = c.createLinearGradient(0, 0, SHEET.width, SHEET.height);
    grad.addColorStop(0, '#454f58'); grad.addColorStop(0.45, '#39424a'); grad.addColorStop(1, '#30373f');
    c.fillStyle = grad; c.fillRect(0, 0, SHEET.width, SHEET.height);
    for (let i = 0; i < 15000; i++) {
      const x = rnd() * SHEET.width, y = rnd() * SHEET.height, r = 0.5 + rnd() * 1.7;
      c.fillStyle = rnd() > 0.5 ? 'rgba(226,232,236,0.13)' : 'rgba(10,14,18,0.16)';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    for (let i = 0; i < 260; i++) { // faint foundry scoring scratches
      const x = rnd() * SHEET.width, y = rnd() * SHEET.height, len = 14 + rnd() * 70;
      c.strokeStyle = 'rgba(210,220,226,0.05)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y + (rnd() - 0.5) * 8); c.stroke();
    }
    for (const lx of [0.22, 0.55, 0.85]) { // tungsten pools from overhead lamps
      const g = c.createRadialGradient(SHEET.width * lx, SHEET.height * 0.42, 20, SHEET.width * lx, SHEET.height * 0.42, 330);
      g.addColorStop(0, 'rgba(255,196,110,0.20)'); g.addColorStop(1, 'rgba(255,196,110,0)');
      c.fillStyle = g; c.fillRect(0, 0, SHEET.width, SHEET.height);
    }
  })();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function text(value, x, y, size, color, align = 'left', font = FONT_UI, weight = '') {
    ctx.font = `${weight} ${size}px ${font}`.trim();
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function line(x1, y1, x2, y2, color, width = 1, dash = null) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
  }
  function circle(x, y, r, fill, stroke = null, width = 1) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function drawRoom() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Timber apron with plank seams, then the brass rail with rivets.
    ctx.fillStyle = PALETTE.apron; ctx.fillRect(28, 62, FIELD.width - 56, FIELD.height - 124);
    for (let x = 28; x < FIELD.width - 28; x += 92) line(x, 62, x, FIELD.height - 62, 'rgba(0,0,0,0.35)', 2);
    for (let y = 62; y < FIELD.height - 62; y += 86) line(28, y, FIELD.width - 28, y, 'rgba(255,205,140,0.05)', 1);
    ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 10;
    ctx.strokeRect(SHEET.x - 18, SHEET.y - 18, SHEET.width + 36, SHEET.height + 36);
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3;
    ctx.strokeRect(SHEET.x - 11, SHEET.y - 11, SHEET.width + 22, SHEET.height + 22);
    ctx.strokeStyle = 'rgba(236,210,154,0.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(SHEET.x - 7, SHEET.y - 7, SHEET.width + 14, SHEET.height + 14);
    for (let x = SHEET.x - 11; x <= SHEET.x + SHEET.width + 11; x += 64) {
      circle(x, SHEET.y - 11, 3.2, PALETTE.brassPale, PALETTE.timberDark);
      circle(x, SHEET.y + SHEET.height + 11, 3.2, PALETTE.brassPale, PALETTE.timberDark);
    }
    for (let y = SHEET.y + 40; y < SHEET.y + SHEET.height; y += 64) {
      circle(SHEET.x - 11, y, 3.2, PALETTE.brassPale, PALETTE.timberDark);
      circle(SHEET.x + SHEET.width + 11, y, 3.2, PALETTE.brassPale, PALETTE.timberDark);
    }
    // Overhead lamp fixtures tucked into the top apron.
    for (const lx of [320, 700, 1080]) {
      line(lx, 62, lx, 76, PALETTE.brass, 3);
      ctx.fillStyle = '#241a10';
      ctx.beginPath(); ctx.moveTo(lx - 26, 88); ctx.lineTo(lx + 26, 88); ctx.lineTo(lx + 12, 74); ctx.lineTo(lx - 12, 74); ctx.closePath(); ctx.fill();
      circle(lx, 90, 5, PALETTE.tungsten);
    }
  }

  function drawSheet(state) {
    ctx.save();
    rr(SHEET.x, SHEET.y, SHEET.width, SHEET.height, 8);
    ctx.clip();
    ctx.drawImage(pebble, SHEET.x, SHEET.y);
    // Carved glide / sweep tracks accumulate across the match.
    for (const w of state.wear) {
      circle(w.x, w.y, w.swept ? 10 : 6, w.swept ? 'rgba(240,246,248,0.055)' : 'rgba(220,230,236,0.028)');
    }
    // Chalk markings: centre line, hog line, tee line, back line, hack.
    line(SHEET.x + 14, HOUSE.y, SHEET.x + SHEET.width - 14, HOUSE.y, 'rgba(233,226,208,0.34)', 2, [14, 10]);
    line(HOG_X, SHEET.y + 12, HOG_X, SHEET.y + SHEET.height - 12, 'rgba(233,226,208,0.55)', 3);
    line(HOUSE.x, SHEET.y + 12, HOUSE.x, SHEET.y + SHEET.height - 12, 'rgba(233,226,208,0.30)', 2);
    line(BACK_X, SHEET.y + 12, BACK_X, SHEET.y + SHEET.height - 12, 'rgba(233,226,208,0.55)', 3);
    text('HOG', HOG_X - 8, SHEET.y + 26, 13, 'rgba(233,226,208,0.7)', 'right', FONT_UI, '700');
    text('BACK', BACK_X + 8, SHEET.y + 26, 13, 'rgba(233,226,208,0.7)', 'left', FONT_UI, '700');
    // The house: amber and verdigris rings on cream, chalk-edged.
    const rings = [[HOUSE.r, TEAM[1].deep], [88, PALETTE.chalk], [58, TEAM[0].deep], [30, PALETTE.chalk]];
    for (const [r, fill] of rings) {
      circle(HOUSE.x, HOUSE.y, r, fill, 'rgba(20,16,10,0.45)', 2);
      circle(HOUSE.x, HOUSE.y, r - 3, null, 'rgba(255,248,230,0.18)', 1);
    }
    circle(HOUSE.x, HOUSE.y, 13, PALETTE.brass, '#6d4c12', 2);
    circle(HOUSE.x, HOUSE.y, 4, '#3a2a0c');
    // Compass ticks around the house.
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, inner = HOUSE.r + 6, outer = HOUSE.r + (i % 6 === 0 ? 20 : 12);
      line(HOUSE.x + Math.cos(a) * inner, HOUSE.y + Math.sin(a) * inner,
        HOUSE.x + Math.cos(a) * outer, HOUSE.y + Math.sin(a) * outer, 'rgba(201,151,63,0.75)', i % 6 === 0 ? 3 : 1.5);
    }
    // Distance ruler along both long edges + foundry stencil, filling the run-in.
    for (let i = 0; i <= 10; i++) {
      const x = HACK.x + i * 82;
      if (x > BACK_X) break;
      line(x, SHEET.y + 8, x, SHEET.y + (i % 5 === 0 ? 26 : 17), 'rgba(201,151,63,0.55)', 2);
      line(x, SHEET.y + SHEET.height - 8, x, SHEET.y + SHEET.height - (i % 5 === 0 ? 26 : 17), 'rgba(201,151,63,0.55)', 2);
      if (i > 0 && i % 2 === 0) text(`${i * 4}m`, x, SHEET.y + 40, 12, 'rgba(233,226,208,0.45)', 'center', FONT_UI, '700');
    }
    circle(HACK.x, HACK.y, 74, null, 'rgba(233,226,208,0.13)', 2);
    circle(HACK.x, HACK.y, 118, null, 'rgba(233,226,208,0.07)', 2);
    ctx.save();
    ctx.globalAlpha = 0.10;
    text('SLATEWARD FOUNDRY · SHEET No.4', 392, SHEET.y + SHEET.height - 52, 30, PALETTE.chalk, 'center', FONT, '700');
    ctx.restore();
    // Hack: twin brass footholds.
    for (const dy of [-17, 17]) {
      rr(HACK.x - 26, HACK.y + dy - 7, 40, 14, 4);
      ctx.fillStyle = '#241a10'; ctx.fill();
      ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }

  function drawStone(s, ghost = false) {
    const team = TEAM[s.team];
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.42;
    // Soft directional contact shadow.
    ctx.beginPath();
    ctx.ellipse(s.x + 6, s.y + 9, STONE_R + 3, STONE_R - 3, 0.3, 0, TAU);
    ctx.fillStyle = 'rgba(5,8,10,0.42)'; ctx.fill();
    // Granite body with polished rim band.
    const g = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
    g.addColorStop(0, '#8d9299'); g.addColorStop(0.55, '#5d646c'); g.addColorStop(1, '#33383f');
    circle(s.x, s.y, STONE_R, g, 'rgba(12,14,16,0.8)', 1.5);
    circle(s.x, s.y, STONE_R - 3.5, null, 'rgba(235,240,244,0.35)', 2);
    if (s.grain) for (const p of s.grain) {
      circle(s.x + Math.cos(p.a + s.angle) * p.r * STONE_R, s.y + Math.sin(p.a + s.angle) * p.r * STONE_R,
        p.s, p.r > 0.55 ? 'rgba(230,235,238,0.5)' : 'rgba(16,20,24,0.55)');
    }
    // Team cap: amber bar handle vs verdigris ring handle — silhouettes differ.
    circle(s.x, s.y, 10.5, team.main, team.deep, 2);
    circle(s.x, s.y, 10.5, null, 'rgba(255,246,220,0.35)', 1);
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.angle);
    if (s.team === 0) {
      rr(-9, -3, 18, 6, 3); ctx.fillStyle = team.deep; ctx.fill();
      rr(-9, -3, 18, 2.4, 1.2); ctx.fillStyle = team.pale; ctx.fill();
      circle(-9, 0, 3.4, team.deep); circle(9, 0, 3.4, team.deep);
    } else {
      circle(0, 0, 6.4, null, team.deep, 3.4);
      circle(0, 0, 6.4, null, team.pale, 1.1);
      ctx.rotate(Math.PI / 4);
      rr(-2.2, -2.2, 4.4, 4.4, 1); ctx.fillStyle = team.deep; ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawBrush(state) {
    const s = state.active;
    if (!s || !s.live || state.phase !== PHASE_SLIDE) return;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 8) return;
    const a = Math.atan2(s.vy, s.vx);
    const bx = s.x + Math.cos(a) * (STONE_R + 26), by = s.y + Math.sin(a) * (STONE_R + 26);
    const sway = Math.sin(state.time * (state.sweeping ? 26 : 7)) * (state.sweeping ? 13 : 4);
    const px = -Math.sin(a), py = Math.cos(a);
    const hx = bx + px * sway, hy = by + py * sway;
    // Speed ribbon behind a fast stone.
    if (speed > 190) {
      const grad = ctx.createLinearGradient(s.x - Math.cos(a) * 120, s.y - Math.sin(a) * 120, s.x, s.y);
      grad.addColorStop(0, 'rgba(255,220,160,0)');
      grad.addColorStop(1, 'rgba(255,220,160,0.28)');
      ctx.strokeStyle = grad; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x - Math.cos(a) * 120, s.y - Math.sin(a) * 120); ctx.lineTo(s.x, s.y); ctx.stroke();
      ctx.lineCap = 'butt';
    }
    // Handle, head, bristles.
    line(hx + px * 46 - Math.cos(a) * 30, hy + py * 46 - Math.sin(a) * 30, hx, hy, '#7a5a34', 6);
    line(hx + px * 46 - Math.cos(a) * 30, hy + py * 46 - Math.sin(a) * 30, hx, hy, '#a87f4c', 2.5);
    ctx.save();
    ctx.translate(hx, hy); ctx.rotate(a + Math.PI / 2);
    rr(-33, -8, 66, 16, 5);
    ctx.fillStyle = state.sweeping ? TEAM[0].main : '#5a4630'; ctx.fill();
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2; ctx.stroke();
    for (let i = -30; i <= 30; i += 4) {
      line(i, 8, i + Math.sin(state.time * 30 + i) * 3, 20, state.sweeping ? '#f4ead2' : '#cbbd9c', 2.2);
    }
    ctx.restore();
    if (state.sweeping) {
      rr(hx - 42, hy - 58, 84, 24, 8);
      ctx.fillStyle = 'rgba(24,18,12,0.88)'; ctx.fill();
      ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.4; ctx.stroke();
      text('SWEEP!', hx, hy - 45, 15, PALETTE.tungsten, 'center', FONT_UI, '800');
    }
  }

  function drawCalipers(state) {
    if (state.phase === PHASE_TITLE) return;
    const scored = scoreEnd(state.stones);
    for (let team = 0; team < 2; team++) {
      const s = world.nearest(team);
      if (!s || Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) > HOUSE.r + STONE_R) continue;
      const cm = Math.round(Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) * 1.55);
      line(HOUSE.x, HOUSE.y, s.x, s.y, TEAM[team].pale, 1.6, [5, 5]);
      circle(s.x, s.y, STONE_R + 6, null, TEAM[team].main, 2.4);
      const mx = HOUSE.x + (s.x - HOUSE.x) * 0.62, my = HOUSE.y + (s.y - HOUSE.y) * 0.62 + (team === 0 ? 26 : -26);
      rr(mx - 34, my - 11, 68, 22, 6);
      ctx.fillStyle = 'rgba(24,18,12,0.88)'; ctx.fill();
      ctx.strokeStyle = TEAM[team].main; ctx.lineWidth = 1.4; ctx.stroke();
      text(`${TEAM[team].short} ${cm}cm`, mx, my + 1, 13, TEAM[team].pale, 'center', FONT_UI, '700');
      if (scored.team === team && scored.points > 0) {
        rr(HOUSE.x - 46, HOUSE.y - HOUSE.r - 2, 92, 24, 8);
        ctx.fillStyle = 'rgba(24,18,12,0.9)'; ctx.fill();
        ctx.strokeStyle = TEAM[team].main; ctx.lineWidth = 1.6; ctx.stroke();
        text(`${TEAM[team].short} COUNTS ${scored.points}`, HOUSE.x, HOUSE.y - HOUSE.r + 11, 13, PALETTE.tungsten, 'center', FONT_UI, '800');
      }
    }
  }

  function drawGhost(state) {
    if (state.phase !== PHASE_AIM && state.phase !== PHASE_AI && state.phase !== PHASE_TITLE) return;
    const { path, shot } = world.predict();
    if (!path || path.length < 2) return;
    const team = TEAM[state.turn];
    for (let i = 2; i < path.length; i += 2) {
      const p = path[i], fade = 1 - i / path.length;
      circle(p.x, p.y, 3.4 + fade * 2.6, team.pale, 'rgba(24,18,12,0.55)', 1.2);
    }
    if (shot.live) {
      drawStone({ ...shot, grain: null }, true);
      circle(shot.x, shot.y, STONE_R + 7, null, team.main, 2);
      // Spin chevron at the predicted rest.
      const dir = state.aimSpin >= 0 ? 1 : -1;
      ctx.strokeStyle = team.pale; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, STONE_R + 15, dir > 0 ? -0.4 : Math.PI + 0.4, dir > 0 ? 1.5 : Math.PI - 1.5, dir < 0);
      ctx.stroke();
    }
    // A fresh stone waiting at the hack, handle angled by the chosen spin.
    drawStone({ team: state.turn, x: HACK.x, y: HACK.y, angle: state.aimAngle + state.aimSpin * 0.7, grain: null });
  }

  function hammerIcon(x, y, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
    rr(-3, -2, 6, 20, 3); ctx.fillStyle = '#8a6a3c'; ctx.fill();
    rr(-11, -11, 22, 10, 3); ctx.fillStyle = color; ctx.fill();
    ctx.restore();
  }

  function drawHud(state, screen) {
    // Editorial masthead rail.
    text('SLATEWARD', 36, 34, 30, PALETTE.ink, 'left', FONT, '700');
    text('FOUNDRY CURLING · EST. ON SLATE', 38, 56, 11, PALETTE.muted, 'left', FONT_UI, '700');
    const mid = FIELD.width / 2;
    rr(mid - 272, 12, 544, 52, 10);
    ctx.fillStyle = 'rgba(33,26,20,0.92)'; ctx.fill();
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.6; ctx.stroke();
    text(`END ${Math.min(state.end, ENDS)} / ${ENDS}`, mid - 252, 38, 19, PALETTE.brassPale, 'left', FONT_UI, '800');
    for (let team = 0; team < 2; team++) {
      const x = mid - 96 + team * 196;
      circle(x, 38, 13, TEAM[team].main, TEAM[team].deep, 2);
      text(TEAM[team].name.toUpperCase(), x + 20, 30, 12, TEAM[team].pale, 'left', FONT_UI, '800');
      text(String(state.totals[team]), x + 20, 50, 21, PALETTE.ink, 'left', FONT, '700');
      if (state.hammer === team) { hammerIcon(x + 118, 32, PALETTE.brass); text('HAMMER', x + 96, 54, 9, PALETTE.muted, 'left', FONT_UI, '700'); }
    }
    text(state.muted ? 'M · SOUND OFF' : 'M · SOUND ON', FIELD.width - 36, 30, 12, PALETTE.muted, 'right', FONT_UI, '700');
    text('P PAUSE · R RESTART', FIELD.width - 36, 50, 12, PALETTE.muted, 'right', FONT_UI, '700');

    // Bottom rail: stones left as pips, message, power gauge, spin dial.
    rr(36, FIELD.height - 58, FIELD.width - 72, 46, 10);
    ctx.fillStyle = 'rgba(33,26,20,0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(201,151,63,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
    for (let team = 0; team < 2; team++) {
      const left = STONES_PER_END - state.thrown[team];
      const baseX = team === 0 ? 54 : 254;
      text(TEAM[team].short, baseX, FIELD.height - 35, 13, TEAM[team].pale, 'left', FONT_UI, '800');
      for (let i = 0; i < STONES_PER_END; i++) {
        circle(baseX + 42 + i * 19, FIELD.height - 35, 7,
          i < left ? TEAM[team].main : 'rgba(255,255,255,0.10)', TEAM[team].deep, 1.4);
      }
    }
    text(state.message || '', 472, FIELD.height - 35, 15, PALETTE.ink, 'left', FONT_UI, '600');

    if (state.phase === PHASE_AIM || state.phase === PHASE_AI || screen === SCREEN_TITLE) {
      // Brass power gauge + spin readout, right end of the rail.
      const gx = FIELD.width - 336, gy = FIELD.height - 46, gw = 190;
      text('WEIGHT', gx, gy - 2, 11, PALETTE.muted, 'left', FONT_UI, '800');
      rr(gx + 58, gy - 8, gw - 58, 14, 7);
      ctx.fillStyle = '#17120d'; ctx.fill();
      ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.4; ctx.stroke();
      const fillW = (gw - 62) * (state.aimPower / 100);
      if (fillW > 4) {
        rr(gx + 60, gy - 6, fillW, 10, 5);
        const g = ctx.createLinearGradient(gx, 0, gx + gw, 0);
        g.addColorStop(0, TEAM[1].main); g.addColorStop(0.55, PALETTE.brass); g.addColorStop(1, '#d9532b');
        ctx.fillStyle = g; ctx.fill();
      }
      text(`${Math.round(state.aimPower)}`, gx + gw + 8, gy - 1, 15, PALETTE.brassPale, 'left', FONT_UI, '800');
      const spinLabel = state.aimSpin < -0.12 ? '◀ CURL LEFT' : state.aimSpin > 0.12 ? 'CURL RIGHT ▶' : 'NO CURL';
      text(`${spinLabel}  A/D`, gx + 58, FIELD.height - 22, 12, TEAM[state.turn].pale, 'left', FONT_UI, '700');
      text('W/S WEIGHT', gx + gw + 8, FIELD.height - 22, 11, PALETTE.muted, 'left', FONT_UI, '700');
    }
  }

  function panel(w, h) {
    const x = (FIELD.width - w) / 2, y = (FIELD.height - h) / 2;
    ctx.fillStyle = 'rgba(16,12,9,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    rr(x, y, w, h, 16);
    ctx.fillStyle = 'rgba(33,26,20,0.97)'; ctx.fill();
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2.4; ctx.stroke();
    rr(x + 8, y + 8, w - 16, h - 16, 12);
    ctx.strokeStyle = 'rgba(201,151,63,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    return { x, y };
  }

  function drawTitle(state) {
    const { x, y } = panel(620, 372);
    text('SLATEWARD', FIELD.width / 2, y + 62, 58, PALETTE.ink, 'center', FONT, '700');
    text('CURLING ON FOUNDRY SLATE', FIELD.width / 2, y + 104, 15, PALETTE.brassPale, 'center', FONT_UI, '800');
    line(x + 90, y + 128, x + 530, y + 128, PALETTE.brass, 1.6);
    const lines = [
      'Amber (you) vs Verdigris — 4 ends, 8 stones each, hammer throws last.',
      'Mouse aims · W/S or wheel sets weight · A/D bends the curl.',
      'Click or Enter to deliver. Hold Space / mouse to sweep.',
      'Only the stone nearest the button scores. Takeouts welcome.',
    ];
    lines.forEach((l, i) => text(l, FIELD.width / 2, y + 162 + i * 32, 17, PALETTE.muted, 'center'));
    rr(FIELD.width / 2 - 150, y + 300, 300, 46, 23);
    ctx.fillStyle = TEAM[0].main; ctx.fill();
    text('CLICK OR PRESS SPACE', FIELD.width / 2, y + 324, 17, '#2a1a05', 'center', FONT_UI, '800');
    void state;
  }

  function drawTally(state) {
    const { x, y } = panel(640, 430);
    text('FINAL TALLY', FIELD.width / 2, y + 48, 34, PALETTE.ink, 'center', FONT, '700');
    text(state.message, FIELD.width / 2, y + 84, 17, PALETTE.brassPale, 'center', FONT_UI, '700');
    const cols = [x + 120, x + 320, x + 470];
    text('END', cols[0], y + 126, 14, PALETTE.muted, 'center', FONT_UI, '800');
    text('AMBER', cols[1], y + 126, 14, TEAM[0].pale, 'center', FONT_UI, '800');
    text('VERDIGRIS', cols[2], y + 126, 14, TEAM[1].pale, 'center', FONT_UI, '800');
    for (let e = 0; e < ENDS; e++) {
      const row = state.endScores[e] || [0, 0];
      const ry = y + 162 + e * 40;
      if (e % 2 === 0) { rr(x + 60, ry - 17, 520, 34, 8); ctx.fillStyle = 'rgba(255,240,210,0.05)'; ctx.fill(); }
      text(String(e + 1), cols[0], ry, 20, PALETTE.ink, 'center', FONT, '700');
      text(row[0] ? String(row[0]) : '—', cols[1], ry, 20, row[0] ? TEAM[0].main : PALETTE.muted, 'center', FONT, '700');
      text(row[1] ? String(row[1]) : '—', cols[2], ry, 20, row[1] ? TEAM[1].main : PALETTE.muted, 'center', FONT, '700');
    }
    line(x + 60, y + 326, x + 580, y + 326, PALETTE.brass, 2);
    text('TOTAL', cols[0], y + 352, 16, PALETTE.muted, 'center', FONT_UI, '800');
    text(String(state.totals[0]), cols[1], y + 352, 34, TEAM[0].main, 'center', FONT, '700');
    text(String(state.totals[1]), cols[2], y + 352, 34, TEAM[1].main, 'center', FONT, '700');
    text('CLICK OR PRESS SPACE FOR A REMATCH', FIELD.width / 2, y + 398, 15, PALETTE.brassPale, 'center', FONT_UI, '800');
  }

  function drawEndBanner(state) {
    const { y } = panel(560, 190);
    text(`END ${state.end} COMPLETE`, FIELD.width / 2, y + 52, 30, PALETTE.ink, 'center', FONT, '700');
    text(state.message, FIELD.width / 2, y + 94, 18, PALETTE.brassPale, 'center', FONT_UI, '700');
    text(`Amber ${state.totals[0]} — ${state.totals[1]} Verdigris · hammer to ${TEAM[state.hammer].name}`,
      FIELD.width / 2, y + 126, 16, PALETTE.muted, 'center');
    text('CLICK FOR THE NEXT END', FIELD.width / 2, y + 160, 14, TEAM[0].pale, 'center', FONT_UI, '800');
  }

  function draw(state, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake ? (Math.random() - 0.5) * state.shake * 7 : 0;
    const shakeY = state.shake ? (Math.random() - 0.5) * state.shake * 5 : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawRoom();
    drawSheet(state);
    drawGhost(state);
    for (const s of state.stones) if (s.live) drawStone(s);
    drawBrush(state);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      circle(p.x, p.y, p.r, '#eef4f2');
    }
    ctx.globalAlpha = 1;
    for (const r of state.rings) {
      ctx.globalAlpha = Math.max(0, r.life * 1.8);
      circle(r.x, r.y, r.r, null, PALETTE.tungsten, 3);
      circle(r.x, r.y, r.r * 0.62, null, '#fff3da', 1.6);
    }
    ctx.globalAlpha = 1;
    drawCalipers(state);
    drawHud(state, screen);
    if (screen === SCREEN_TITLE || state.phase === PHASE_TITLE) drawTitle(state);
    else if (state.phase === PHASE_OVER) drawTally(state);
    else if (state.phase === PHASE_END) drawEndBanner(state);
    else if (screen === SCREEN_PAUSED) {
      const { y } = panel(420, 170);
      text('PAUSED', FIELD.width / 2, y + 62, 36, PALETTE.ink, 'center', FONT, '700');
      text('The slate waits. Press P to resume.', FIELD.width / 2, y + 108, 16, PALETTE.muted, 'center');
    }
  }

  return { draw, view };
}
