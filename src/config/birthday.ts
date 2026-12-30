/**
 * Resolves a file in public/ safely across local dev, Vercel root, and GitHub Pages subpaths.
 */
export function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}

export const BIRTHDAY_INFO = {
  honoree: 'Khánh Ly',
  dateText: '31/12/2026',
  title: 'Happy Birthday Khánh Ly',
  bannerText: 'Happy Birthday',
  easelGreeting: 'Happy Birthday',
  photoUrl: '/khanhly.png',
  musicUrl: '/happybirthdaymusic.mp3',
} as const;

export const PALETTE = {
  skyZenith: '#4aa3e8',
  skyMid: '#98d9fc',
  skyHorizon: '#fff5df',
  sunCore: '#fffdf0',
  sunHalo: '#ffe8a8',
  oceanDeep: '#218bc9',
  oceanShallow: '#4fd0d3',
  oceanFoam: '#f5feff',
  sandDry: '#f5dfb6',
  sandWet: '#dcb888',
  cobbleLight: '#e7d7c2',
  cobbleMid: '#d9c5ae',
  cobbleWarm: '#c9b098',
  cobbleGrout: '#9c8572',
  woodLight: '#b88255',
  woodMid: '#a97449',
  woodDark: '#7d5232',
  bannerPink: '#eb8aa2',
  bannerCream: '#fffdf8',
  buntingPink: '#fbd5dc',
  buntingYellow: '#fde7b2',
  buntingBlue: '#cde8fb',
  bearPink: '#f4a8bc',
  bearCream: '#f2d7b4',
  bearBlue: '#9ecdf0',
  bearMuzzle: '#fff3e2',
  hibiscusPink: '#f07c98',
  pampasPink: '#f5a6b8',
  pampasWarm: '#f7c582',
  foliageDark: '#4f9458',
  foliageBright: '#6eb464',
  chibiHair: '#3a2522',
  chibiDress: '#a8283a',
  chibiWhite: '#fffaf5',
  chibiSkin: '#ffe3d0',
  chibiShoe: '#2b2124',
  outline: '#4a2c2a',
  sparkMachineBody: '#323640',
  sparkMachineNozzle: '#9da5b4',
  sparkColors: [
    '#c26bff', // far-left: violet-purple
    '#ff5ec4', // mid-left: magenta pink
    '#4de6ff', // rear-left: ice cyan
    '#ffd452', // left-center behind arch: warm gold
    '#ff8458', // right-center behind arch: coral peach-orange
    '#ffe066', // rear-right behind easel: golden yellow
    '#4ef289', // mid-right: emerald mint
    '#ff5e3a', // far-right: flame red-orange
  ],
} as const;

export interface SparkMachineConfig {
  readonly id: number;
  readonly name: string;
  readonly pos: readonly [number, number, number];
  readonly color: string;
}

export const WORLD_LAYOUT = {
  plazaRadius: 6.8,
  beachSlopeEndRadius: 14.5,
  playableRadius: 13.8,
  oceanY: -0.48,
  sandBottomY: -0.52,
  spawnPos: [0, 0, 2.8] as readonly [number, number, number],
  spawnYaw: 0, // Facing +Z toward camera smiling on frame 1
  tablePos: [0, 0, -1.35] as readonly [number, number, number],
  cakePos: [0, 0.72, -1.35] as readonly [number, number, number],
  archPos: [0, 0, -3.2] as readonly [number, number, number],
  archWidth: 4.6,
  archHeight: 3.2,
  easelPos: [2.35, 0, -1.15] as readonly [number, number, number],
  easelRotY: -0.45,
  bearPositions: [
    [-1.35, 0, -2.55],
    [0, 0, -2.55],
    [1.35, 0, -2.55],
  ] as readonly (readonly [number, number, number])[],
  lanternPositions: [
    [-2.45, 0, 5.6],
    [2.45, 0, 5.6],
  ] as readonly (readonly [number, number, number])[],
  palmPositions: [
    [-7.8, -5.2, 0.14],
    [-9.2, -0.8, 0.16],
    [-7.6, 5.2, 0.12],
    [7.8, -5.2, -0.14],
    [9.2, -0.8, -0.16],
    [7.6, 5.2, -0.12],
    [-5.8, 9.6, 0.1],
    [5.8, 9.6, -0.1],
  ] as readonly (readonly [number, number, number])[], // [x, z, leanRad]
  sparkMachinePositions: [
    { id: 0, name: 'spark-far-left', pos: [-4.5, 0, 1.0], color: PALETTE.sparkColors[0] },
    { id: 1, name: 'spark-mid-left', pos: [-3.7, 0, -0.7], color: PALETTE.sparkColors[1] },
    { id: 2, name: 'spark-rear-left', pos: [-2.9, 0, -2.3], color: PALETTE.sparkColors[2] },
    { id: 3, name: 'spark-arch-left', pos: [-1.1, 0, -3.7], color: PALETTE.sparkColors[3] },
    { id: 4, name: 'spark-arch-right', pos: [1.1, 0, -3.7], color: PALETTE.sparkColors[4] },
    { id: 5, name: 'spark-rear-right', pos: [2.9, 0, -2.3], color: PALETTE.sparkColors[5] },
    { id: 6, name: 'spark-mid-right', pos: [3.7, 0, -0.7], color: PALETTE.sparkColors[6] },
    { id: 7, name: 'spark-far-right', pos: [4.5, 0, 1.0], color: PALETTE.sparkColors[7] },
  ] as readonly SparkMachineConfig[],
  candleTriggerRadius: 2.6,
  candleExitRadius: 2.8,
} as const;
