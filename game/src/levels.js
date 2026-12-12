// The descent: five named vaults, then endless deeper water.
//
// Each level grows the maze, adds a second gate, speeds the Drowned Warden
// up and floods more corridors, so "harder" always has a visible reason.
// Themes shift the stone palette as you sink: teal shallows, violet dark,
// ember-lit forge vault, mossy cistern, then the black-blue Deep.

export const THEMES = [
  {
    name: 'The Shallows',
    floorA: '#173f3c', floorB: '#123331', wall: '#2e6b62', wallTop: '#4b968a',
    wallEdge: '#0a2422', water: 'rgba(64,190,205,0.34)', accent: '#ffc460',
    glow: 'rgba(255,180,84,', bg: '#071a19',
  },
  {
    name: 'The Violet Dark',
    floorA: '#2c2447', floorB: '#231c3a', wall: '#4c3f7d', wallTop: '#7563b3',
    wallEdge: '#17112c', water: 'rgba(130,110,230,0.30)', accent: '#ffd166',
    glow: 'rgba(255,190,92,', bg: '#120e24',
  },
  {
    name: 'The Ember Vault',
    floorA: '#45301f', floorB: '#38261a', wall: '#7a4b2a', wallTop: '#a8703f',
    wallEdge: '#241407', water: 'rgba(255,140,60,0.22)', accent: '#ffe08a',
    glow: 'rgba(255,170,70,', bg: '#1d1007',
  },
  {
    name: 'The Moss Cistern',
    floorA: '#24402a', floorB: '#1b3321', wall: '#3f7048', wallTop: '#63a06e',
    wallEdge: '#0e2013', water: 'rgba(90,210,160,0.30)', accent: '#ffe9a3',
    glow: 'rgba(255,205,110,', bg: '#0a1a0e',
  },
  {
    name: 'The Lanterndeep',
    floorA: '#16283f', floorB: '#101f33', wall: '#2c4a6e', wallTop: '#4a74a3',
    wallEdge: '#081426', water: 'rgba(80,160,255,0.32)', accent: '#ffd98a',
    glow: 'rgba(255,196,96,', bg: '#050f1d',
  },
];

const BASE_LEVELS = [
  { cols: 15, rows: 11, gates: 1, braid: 0.10, gems: 6,  oilFlasks: 2, flooded: 0.05, wardenMs: 540, parSeconds: 75 },
  { cols: 19, rows: 13, gates: 1, braid: 0.14, gems: 8,  oilFlasks: 3, flooded: 0.08, wardenMs: 470, parSeconds: 105 },
  { cols: 21, rows: 15, gates: 2, braid: 0.16, gems: 10, oilFlasks: 3, flooded: 0.10, wardenMs: 430, parSeconds: 140 },
  { cols: 25, rows: 17, gates: 2, braid: 0.18, gems: 12, oilFlasks: 4, flooded: 0.12, wardenMs: 390, parSeconds: 180 },
  { cols: 29, rows: 19, gates: 2, braid: 0.20, gems: 14, oilFlasks: 4, flooded: 0.14, wardenMs: 355, parSeconds: 225 },
];

/** Config for a 0-based level index; past the fifth vault it keeps sinking. */
export function levelConfig(levelIndex) {
  const theme = THEMES[Math.min(levelIndex, THEMES.length - 1)];
  if (levelIndex < BASE_LEVELS.length) {
    return { ...BASE_LEVELS[levelIndex], theme, depth: levelIndex + 1 };
  }
  const extra = levelIndex - (BASE_LEVELS.length - 1);
  const last = BASE_LEVELS[BASE_LEVELS.length - 1];
  return {
    cols: Math.min(37, last.cols + extra * 2),
    rows: Math.min(25, last.rows + extra * 2),
    gates: 2,
    braid: 0.22,
    gems: last.gems + extra * 2,
    oilFlasks: 5,
    flooded: 0.16,
    wardenMs: Math.max(300, last.wardenMs - extra * 15),
    parSeconds: last.parSeconds + extra * 45,
    theme,
    depth: levelIndex + 1,
  };
}

/** Gate/key colour pairs, in the order gates bar the route out. */
export const GATE_KINDS = [
  { id: 'brass', label: 'Brass', color: '#ffc94d', dark: '#8a5a12' },
  { id: 'silver', label: 'Silver', color: '#d7e6f5', dark: '#5d748c' },
];
