export type MinigameCharacter = 'sonic' | 'shadow' | 'duo';
export type MinigameCategory = 'action' | 'reflex' | 'memory';
export type MinigameId =
  | 'ring-dash'
  | 'chaos-blink'
  | 'ring-catch'
  | 'spindash-strike'
  | 'emerald-match'
  | 'rival-sprint'
  | 'bumper-bounce'
  | 'reflex-lock'
  | 'orbital-dodge'
  | 'pattern-echo'
  | 'speed-slider'
  | 'ring-flappy'
  | 'aim-burst'
  | 'safe-trail';

export interface MinigameMeta {
  id: MinigameId;
  indexLabel: string;
  title: string;
  character: MinigameCharacter;
  category: MinigameCategory;
  scoreUnit: 'pts' | 'ms' | 'moves' | 'lvl' | 's';
  lowerIsBetter?: boolean;
  summary: string;
  controlsHint: string;
  accent: 'cobalt' | 'crimson' | 'ink';
}

export const MINIGAME_CATALOG: readonly MinigameMeta[] = [
  {
    id: 'ring-dash',
    indexLabel: '01',
    title: 'Ring Dash',
    character: 'sonic',
    category: 'action',
    scoreUnit: 'pts',
    summary: 'Bomb down a 16-bit City Escape street—dodge taxis, smash crates, hit jump ramps, and roll under beams.',
    controlsHint: 'A/D or ←/→ Lanes · Space/↑ Jump · S/↓ Roll',
    accent: 'cobalt',
  },
  {
    id: 'chaos-blink',
    indexLabel: '02',
    title: 'Chaos Blink',
    character: 'shadow',
    category: 'action',
    scoreUnit: 'pts',
    summary: 'Skate a 16-bit night highway—switch lanes and Chaos Blink straight through crimson laser gates.',
    controlsHint: 'A/D or ←/→ Lanes · Space to Blink',
    accent: 'crimson',
  },
  {
    id: 'ring-catch',
    indexLabel: '03',
    title: 'Ring Catch',
    character: 'duo',
    category: 'action',
    scoreUnit: 'pts',
    summary: 'Sweep across the floor catching falling rings while dodging red hazards.',
    controlsHint: 'A/D, Arrows, or Drag to Move',
    accent: 'cobalt',
  },
  {
    id: 'spindash-strike',
    indexLabel: '04',
    title: 'Spindash Strike',
    character: 'duo',
    category: 'reflex',
    scoreUnit: 'pts',
    summary: 'Tap Sonic and Shadow targets as they pop out in a 30-second sprint.',
    controlsHint: 'Click / Tap tiles · Avoid spikes',
    accent: 'ink',
  },
  {
    id: 'emerald-match',
    indexLabel: '05',
    title: 'Emerald Match',
    character: 'duo',
    category: 'memory',
    scoreUnit: 'moves',
    lowerIsBetter: true,
    summary: 'Flip 16 cards and match every Sonic, Shadow, ring, and emblem pair.',
    controlsHint: 'Click / Tap two cards to flip',
    accent: 'cobalt',
  },
  {
    id: 'rival-sprint',
    indexLabel: '06',
    title: 'Rival Sprint',
    character: 'duo',
    category: 'reflex',
    scoreUnit: 's',
    lowerIsBetter: true,
    summary: 'Outrun your rival to the finish line by timing taps inside the boost meter.',
    controlsHint: 'Space or Tap button to sprint',
    accent: 'crimson',
  },
  {
    id: 'bumper-bounce',
    indexLabel: '07',
    title: 'Bumper Bounce',
    character: 'sonic',
    category: 'action',
    scoreUnit: 'pts',
    summary: 'Launch spinning Sonic off the paddle to shatter every bumper block.',
    controlsHint: 'A/D, Arrows, or Mouse to Steer',
    accent: 'cobalt',
  },
  {
    id: 'reflex-lock',
    indexLabel: '08',
    title: 'Reflex Lock',
    character: 'shadow',
    category: 'reflex',
    scoreUnit: 'ms',
    lowerIsBetter: true,
    summary: 'Wait for the crimson flash and strike instantly across five timed rounds.',
    controlsHint: 'Space or Tap on flash',
    accent: 'crimson',
  },
  {
    id: 'orbital-dodge',
    indexLabel: '09',
    title: 'Orbital Dodge',
    character: 'shadow',
    category: 'action',
    scoreUnit: 'pts',
    summary: 'Weave through sweeping spheres inside the arena while collecting rings.',
    controlsHint: 'WASD / Arrows or Pointer to Glide',
    accent: 'ink',
  },
  {
    id: 'pattern-echo',
    indexLabel: '10',
    title: 'Pattern Echo',
    character: 'duo',
    category: 'memory',
    scoreUnit: 'lvl',
    summary: 'Watch the four-pad sequence expand each round and repeat it cleanly.',
    controlsHint: 'Click / Tap pads or keys 1-4',
    accent: 'ink',
  },
  {
    id: 'speed-slider',
    indexLabel: '11',
    title: 'Speed Slider',
    character: 'sonic',
    category: 'memory',
    scoreUnit: 'moves',
    lowerIsBetter: true,
    summary: 'Slide the 3×3 tiles back into numerical order in as few moves as possible.',
    controlsHint: 'Click / Tap tile or Arrow Keys',
    accent: 'cobalt',
  },
  {
    id: 'ring-flappy',
    indexLabel: '12',
    title: 'Ring Glide',
    character: 'sonic',
    category: 'action',
    scoreUnit: 'pts',
    summary: 'Boost through laser gates and thread bonus golden rings as pace builds.',
    controlsHint: 'Space / Up / Tap to Boost',
    accent: 'cobalt',
  },
  {
    id: 'aim-burst',
    indexLabel: '13',
    title: 'Aim Burst',
    character: 'shadow',
    category: 'reflex',
    scoreUnit: 'pts',
    summary: 'Strike shrinking targets in a 25-second rush to stack combo streaks.',
    controlsHint: 'Click / Tap targets before they shrink',
    accent: 'crimson',
  },
  {
    id: 'safe-trail',
    indexLabel: '14',
    title: 'Safe Trail',
    character: 'duo',
    category: 'action',
    scoreUnit: 'pts',
    summary: 'Cross five sweeping energy lanes as Sonic or Shadow to grab the goal ring.',
    controlsHint: 'WASD / Arrows or D-pad to Cross',
    accent: 'ink',
  },
];

export type ArcadeRecords = Partial<Record<MinigameId, number>>;

export const ARCADE_STORAGE_KEY = 'soundbreak_arcade_records_v1';

/**
 * Returns true if `candidate` improves upon `current` according to game scoring rules.
 */
export function isBetterRecord(
  candidate: number,
  current: number | undefined,
  lowerIsBetter = false
): boolean {
  if (!Number.isFinite(candidate) || candidate < 0) return false;
  if (lowerIsBetter && candidate === 0) return false;
  if (current === undefined || !Number.isFinite(current)) return true;
  return lowerIsBetter ? candidate < current : candidate > current;
}

/**
 * Formats a minigame score cleanly for tabular display.
 */
export function formatRecordValue(value: number | undefined, meta: MinigameMeta): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  if (meta.scoreUnit === 's') return `${value.toFixed(2)}s`;
  if (meta.scoreUnit === 'ms') return `${Math.round(value)} ms`;
  if (meta.scoreUnit === 'moves') return `${Math.round(value)} moves`;
  if (meta.scoreUnit === 'lvl') return `Lvl ${Math.round(value)}`;
  return `${Math.round(value)} pts`;
}

/**
 * Axis-aligned bounding-box collision check with optional inset padding for fair hitboxes.
 */
export function aabbOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  inset = 0
): boolean {
  return (
    ax + inset < bx + bw - inset &&
    ax + aw - inset > bx + inset &&
    ay + inset < by + bh - inset &&
    ay + ah - inset > by + inset
  );
}

/**
 * Circle-vs-circle overlap helper.
 */
export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const rSum = ar + br;
  return dx * dx + dy * dy < rSum * rSum;
}

/**
 * Deterministic Fisher-Yates shuffle returning a new array.
 */
export function shuffleItems<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Builds the 16-card deck (8 pairs) for Emerald Match.
 */
export function createMatchDeck(rng: () => number = Math.random): string[] {
  const pairIds = [
    'sonic-idle',
    'sonic-run',
    'sonic-spin',
    'shadow-idle',
    'shadow-run',
    'shadow-dash',
    'emblem',
    'ring',
  ];
  return shuffleItems([...pairIds, ...pairIds], rng);
}

/**
 * Evaluates a Rival Sprint timing tap based on needle position (0..1).
 */
export function getSprintBoostDelta(meterPos: number): { delta: number; tier: 'perfect' | 'good' | 'miss' } {
  const clamped = Math.max(0, Math.min(1, meterPos));
  const distFromCenter = Math.abs(clamped - 0.5);
  if (distFromCenter <= 0.1) return { delta: 7.5, tier: 'perfect' };
  if (distFromCenter <= 0.24) return { delta: 4.5, tier: 'good' };
  return { delta: 2.0, tier: 'miss' };
}

/**
 * Computes combo multiplier for catches and hits.
 */
export function computeComboMultiplier(streak: number): number {
  if (streak >= 15) return 4;
  if (streak >= 8) return 3;
  if (streak >= 4) return 2;
  return 1;
}

export interface ArcadeRankInfo {
  title: 'Rookie' | 'Sprinter' | 'Challenger' | 'Rival' | 'Legend';
  nextTarget: number | null;
}

/**
 * Returns the player's current arcade rank title based on how many games have a saved record.
 */
export function getArcadeRank(clearedCount: number, totalCount: number): ArcadeRankInfo {
  const safeTotal = Math.max(1, totalCount);
  const ratio = clearedCount / safeTotal;
  if (clearedCount >= safeTotal) return { title: 'Legend', nextTarget: null };
  if (ratio >= 0.7) return { title: 'Rival', nextTarget: safeTotal };
  if (ratio >= 0.35) return { title: 'Challenger', nextTarget: Math.ceil(safeTotal * 0.7) };
  if (clearedCount >= 1) return { title: 'Sprinter', nextTarget: Math.ceil(safeTotal * 0.35) };
  return { title: 'Rookie', nextTarget: 1 };
}

/**
 * Checks whether a 3x3 sliding puzzle board (0 represents the empty slot) is mathematically solvable.
 */
export function isSolvable3x3(tiles: readonly number[]): boolean {
  if (tiles.length !== 9) return false;
  let inversions = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    if (tiles[i] === 0) continue;
    for (let j = i + 1; j < tiles.length; j += 1) {
      if (tiles[j] === 0) continue;
      if (tiles[i]! > tiles[j]!) inversions += 1;
    }
  }
  return inversions % 2 === 0;
}

/**
 * Returns valid adjacent tile indices that can slide into the empty index on a 3x3 board.
 */
export function getAdjacentSliderMoves(emptyIdx: number): number[] {
  if (emptyIdx < 0 || emptyIdx > 8) return [];
  const row = Math.floor(emptyIdx / 3);
  const col = emptyIdx % 3;
  const moves: number[] = [];
  if (row > 0) moves.push(emptyIdx - 3);
  if (row < 2) moves.push(emptyIdx + 3);
  if (col > 0) moves.push(emptyIdx - 1);
  if (col < 2) moves.push(emptyIdx + 1);
  return moves;
}

export function isSliderSolved(tiles: readonly number[]): boolean {
  if (tiles.length !== 9) return false;
  for (let i = 0; i < 8; i += 1) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[8] === 0;
}

/**
 * Generates a guaranteed-solvable, non-solved 3x3 sliding puzzle board by walking valid moves from solved state.
 */
export function createSolvableSlider(steps = 44, rng: () => number = Math.random): number[] {
  const board = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  let emptyIdx = 8;
  let prevEmpty = -1;
  const count = Math.max(8, steps);
  for (let i = 0; i < count; i += 1) {
    const candidates = getAdjacentSliderMoves(emptyIdx).filter((m) => m !== prevEmpty);
    const pool = candidates.length > 0 ? candidates : getAdjacentSliderMoves(emptyIdx);
    const pick = pool[Math.floor(rng() * pool.length) % pool.length]!;
    [board[emptyIdx], board[pick]] = [board[pick]!, board[emptyIdx]!];
    prevEmpty = emptyIdx;
    emptyIdx = pick;
  }
  if (isSliderSolved(board)) {
    const fallback = getAdjacentSliderMoves(emptyIdx)[0]!;
    [board[emptyIdx], board[fallback]] = [board[fallback]!, board[emptyIdx]!];
  }
  return board;
}

/**
 * Safely parses stored records from localStorage JSON.
 */
export function parseArcadeRecords(raw: string | null): ArcadeRecords {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const validIds = new Set<string>(MINIGAME_CATALOG.map((g) => g.id));
    const result: ArcadeRecords = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (validIds.has(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        result[k as MinigameId] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function loadArcadeRecords(): ArcadeRecords {
  if (typeof window === 'undefined') return {};
  try {
    return parseArcadeRecords(window.localStorage.getItem(ARCADE_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function saveArcadeRecord(
  current: ArcadeRecords,
  gameId: MinigameId,
  value: number
): ArcadeRecords {
  const meta = MINIGAME_CATALOG.find((g) => g.id === gameId);
  if (!meta) return current;
  if (!isBetterRecord(value, current[gameId], meta.lowerIsBetter)) return current;
  const next: ArcadeRecords = { ...current, [gameId]: value };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ARCADE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
