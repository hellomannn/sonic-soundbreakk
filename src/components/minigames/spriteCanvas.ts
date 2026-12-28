import { KEY_ART, PROCESSED_ASSETS } from '../../data/soundbreak';

/**
 * Minigame-exclusive 3D sprite strips (never imported or displayed in site UI).
 */
const MINIGAME_3D_SPRITES = {
  sonic3dBackRun: '/assets/processed/minigames/sonic3d-back-run.png',
  sonic3dBackSpin: '/assets/processed/minigames/sonic3d-back-spin.png',
  sonic3dBackIdle: '/assets/processed/minigames/sonic3d-back-idle.png',
  sonic3dSideRun: '/assets/processed/minigames/sonic3d-side-run.png',
  sonic3dSideIdle: '/assets/processed/minigames/sonic3d-side-idle.png',
  shadow3dBackRun: '/assets/processed/minigames/shadow3d-back-run.png',
  shadow3dBackLean: '/assets/processed/minigames/shadow3d-back-lean.png',
  shadow3dBackIdle: '/assets/processed/minigames/shadow3d-back-idle.png',
  shadow3dBackDash: '/assets/processed/minigames/shadow3d-back-dash.png',
  shadow3dSideRun: '/assets/processed/minigames/shadow3d-side-run.png',
  shadow3dSideIdle: '/assets/processed/minigames/shadow3d-side-idle.png',
} as const;

export interface SpriteSheetDef {
  cellW: number;
  cellH: number;
  frames: number;
  nativeFacing: 'left' | 'right';
  smooth?: boolean;
}

export const SPRITE_SHEETS = {
  // Minigame-only 3D Sonic sprites (back-facing for 2.5D chase, side-facing for horizontal games)
  sonic3dBackRun: { cellW: 88, cellH: 114, frames: 7, nativeFacing: 'right', smooth: true },
  sonic3dBackSpin: { cellW: 82, cellH: 82, frames: 8, nativeFacing: 'right', smooth: true },
  sonic3dBackIdle: { cellW: 86, cellH: 116, frames: 2, nativeFacing: 'right', smooth: true },
  sonic3dSideRun: { cellW: 132, cellH: 104, frames: 4, nativeFacing: 'right', smooth: true },
  sonic3dSideIdle: { cellW: 104, cellH: 120, frames: 2, nativeFacing: 'right', smooth: true },

  // Minigame-only 3D Shadow sprites (back-facing for 2.5D chase, side-facing for horizontal games)
  shadow3dBackRun: { cellW: 36, cellH: 44, frames: 4, nativeFacing: 'right', smooth: false },
  shadow3dBackLean: { cellW: 36, cellH: 44, frames: 2, nativeFacing: 'right', smooth: false },
  shadow3dBackIdle: { cellW: 36, cellH: 44, frames: 2, nativeFacing: 'right', smooth: false },
  shadow3dBackDash: { cellW: 36, cellH: 52, frames: 4, nativeFacing: 'right', smooth: false },
  shadow3dSideRun: { cellW: 36, cellH: 44, frames: 4, nativeFacing: 'right', smooth: false },
  shadow3dSideIdle: { cellW: 36, cellH: 44, frames: 1, nativeFacing: 'right', smooth: false },

  // Legacy 16-bit references preserved for fallback compatibility
  sonicIdle: { cellW: 44, cellH: 42, frames: 6, nativeFacing: 'left', smooth: false },
  sonicRun: { cellW: 44, cellH: 42, frames: 8, nativeFacing: 'left', smooth: false },
  sonicSpin: { cellW: 44, cellH: 42, frames: 5, nativeFacing: 'left', smooth: false },
  shadowIdle: { cellW: 48, cellH: 44, frames: 4, nativeFacing: 'right', smooth: false },
  shadowRun: { cellW: 52, cellH: 44, frames: 8, nativeFacing: 'right', smooth: false },
  shadowDash: { cellW: 48, cellH: 44, frames: 5, nativeFacing: 'right', smooth: false },
} as const satisfies Record<string, SpriteSheetDef>;

export type SpriteSheetName = keyof typeof SPRITE_SHEETS;

export interface LoadedArcadeAssets {
  images: Partial<
    Record<
      | SpriteSheetName
      | 'emblem'
      | 'shadowPortrait'
      | 'cityEscapeBg'
      | 'shadowCityBg'
      | 'emeraldSkyBg',
      HTMLImageElement
    >
  >;
}

let cachedPromise: Promise<LoadedArcadeAssets> | null = null;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function preloadArcadeAssets(): Promise<LoadedArcadeAssets> {
  if (cachedPromise) return cachedPromise;
  cachedPromise = (async () => {
    const entries: Array<[keyof LoadedArcadeAssets['images'], string]> = [
      ['sonic3dBackRun', MINIGAME_3D_SPRITES.sonic3dBackRun],
      ['sonic3dBackSpin', MINIGAME_3D_SPRITES.sonic3dBackSpin],
      ['sonic3dBackIdle', MINIGAME_3D_SPRITES.sonic3dBackIdle],
      ['sonic3dSideRun', MINIGAME_3D_SPRITES.sonic3dSideRun],
      ['sonic3dSideIdle', MINIGAME_3D_SPRITES.sonic3dSideIdle],
      ['shadow3dBackRun', MINIGAME_3D_SPRITES.shadow3dBackRun],
      ['shadow3dBackLean', MINIGAME_3D_SPRITES.shadow3dBackLean],
      ['shadow3dBackIdle', MINIGAME_3D_SPRITES.shadow3dBackIdle],
      ['shadow3dBackDash', MINIGAME_3D_SPRITES.shadow3dBackDash],
      ['shadow3dSideRun', MINIGAME_3D_SPRITES.shadow3dSideRun],
      ['shadow3dSideIdle', MINIGAME_3D_SPRITES.shadow3dSideIdle],
      ['sonicIdle', PROCESSED_ASSETS.sonicIdle],
      ['sonicRun', PROCESSED_ASSETS.sonicRun],
      ['sonicSpin', PROCESSED_ASSETS.sonicSpin],
      ['shadowIdle', PROCESSED_ASSETS.shadowIdle],
      ['shadowRun', PROCESSED_ASSETS.shadowRun],
      ['shadowDash', PROCESSED_ASSETS.shadowDash],
      ['emblem', PROCESSED_ASSETS.emblem],
      ['shadowPortrait', PROCESSED_ASSETS.shadowPortrait],
      ['cityEscapeBg', KEY_ART.cityEscape16Bit],
      ['shadowCityBg', KEY_ART.shadowCity16Bit],
      ['emeraldSkyBg', KEY_ART.emeraldSky16Bit],
    ];
    const images: LoadedArcadeAssets['images'] = {};
    await Promise.all(
      entries.map(async ([name, url]) => {
        const img = await loadImage(url);
        if (img) images[name] = img;
      })
    );
    return { images };
  })();
  return cachedPromise;
}

/**
 * Draws a single frame from a preloaded sprite sheet anchored at bottom-center (x, bottomY).
 */
export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  assets: LoadedArcadeAssets,
  sheetName: SpriteSheetName,
  frameIndex: number,
  centerX: number,
  bottomY: number,
  scale = 1.6,
  facing: 'left' | 'right' = 'right',
  scaleX = 1,
  scaleY = 1,
  alpha = 1
): void {
  const img = assets.images[sheetName];
  if (!img) return;
  const def = SPRITE_SHEETS[sheetName] as SpriteSheetDef;
  const frame = ((Math.floor(frameIndex) % def.frames) + def.frames) % def.frames;
  const flip = def.nativeFacing !== facing;
  const drawW = def.cellW * scale;
  const drawH = def.cellH * scale;

  ctx.save();
  ctx.imageSmoothingEnabled = Boolean(def.smooth);
  ctx.globalAlpha *= alpha;
  ctx.translate(centerX, bottomY);
  ctx.scale((flip ? -1 : 1) * scaleX, scaleY);
  ctx.drawImage(img, frame * def.cellW, 0, def.cellW, def.cellH, -drawW / 2, -drawH, drawW, drawH);
  ctx.restore();
}

/**
 * Draws a crisp golden ring with inner shadow & specular glint.
 */
export function drawGoldRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  spinPhase: number
): void {
  const widthScale = Math.max(0.28, Math.abs(Math.cos(spinPhase)));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(widthScale, 1);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(3, radius * 0.34);
  ctx.strokeStyle = '#92400E';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2.2, radius * 0.24);
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-radius * 0.15, -radius * 0.15, radius * 0.72, -Math.PI * 0.9, -Math.PI * 0.25);
  ctx.lineWidth = Math.max(1.5, radius * 0.14);
  ctx.strokeStyle = '#FEF3C7';
  ctx.stroke();

  ctx.restore();
}

/**
 * Simple pooled canvas particle ring buffer to prevent GC spikes during 60Hz bursts.
 */
export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export function createParticlePool(capacity = 80): Particle[] {
  return Array.from({ length: capacity }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.4,
    size: 4,
    color: '#F59E0B',
  }));
}

export function spawnBurst(
  pool: Particle[],
  x: number,
  y: number,
  color: string,
  count = 8,
  speed = 180
): void {
  let spawned = 0;
  for (let i = 0; i < pool.length && spawned < count; i += 1) {
    const p = pool[i]!;
    if (p.active) continue;
    const angle = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.5;
    const mag = speed * (0.45 + Math.random() * 0.7);
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * mag;
    p.vy = Math.sin(angle) * mag - 40;
    p.life = 0;
    p.maxLife = 0.28 + Math.random() * 0.24;
    p.size = 3 + Math.random() * 3.5;
    p.color = color;
    spawned += 1;
  }
}

export function updateAndDrawParticles(
  ctx: CanvasRenderingContext2D,
  pool: Particle[],
  dt: number,
  gravity = 320
): void {
  for (let i = 0; i < pool.length; i += 1) {
    const p = pool[i]!;
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      continue;
    }
    p.vy += gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const t = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
