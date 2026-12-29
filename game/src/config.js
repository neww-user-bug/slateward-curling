// Slateward — every tuning number and colour in one place. The sheet is a fixed
// 1280x720 logical foundry slab; the renderer scales it, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

/** The slate sheet itself, inside its timber apron and brass rails. */
export const SHEET = { x: 64, y: 98, width: 1152, height: 524 };
export const HOUSE = { x: 982, y: 360, r: 118 };   // outer ring; button at the centre
export const HACK = { x: 158, y: 360 };              // where every stone is delivered from
export const HOG_X = 468;                            // a stone stopping short of here is removed
export const BACK_X = 1128;                          // fully past here is out of play
export const STONE_R = 17;

export const ENDS = 4;
export const STONES_PER_END = 8;                     // per team, thrown alternately

export const PHYSICS = {
  friction: 95,          // px/s^2 of slate drag at full pebble
  sweepFriction: 0.52,   // sweeping polishes the path: drag falls to this fraction
  sweepCurl: 0.35,       // ...and the stone holds its line far straighter
  curl: 13.5,            // lateral px/s^2 at full spin, growing as the stone slows
  restitution: 0.94,     // granite on granite: nearly elastic
  stopSpeed: 7,          // below this the pebble wins and the stone settles
  minSpeed: 150,         // power 0
  maxSpeed: 565,         // power 100 — a firm takeout weight
};

export const TEAM = [
  { name: 'Amber', short: 'AMB', main: '#e8a33d', deep: '#9a5b14', pale: '#f6cf8a' },
  { name: 'Verdigris', short: 'VER', main: '#3fa08c', deep: '#1d5c4e', pale: '#9fd8c8' },
];

export const PALETTE = {
  backdrop: '#171310',
  apron: '#2b211a',
  timber: '#4a3626',
  timberDark: '#33241a',
  brass: '#c9973f',
  brassPale: '#ecd29a',
  slate: '#39424a',
  slateDeep: '#2c333b',
  slatePale: '#4a555f',
  chalk: '#e9e2d0',
  ink: '#f2ead8',
  muted: '#b6a98f',
  panel: '#211a14',
  tungsten: '#ffca7a',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'slateward.best';
