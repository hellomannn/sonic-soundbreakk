import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { circlesOverlap, computeComboMultiplier } from '../../utils/minigameLogic';
import {
  createParticlePool,
  drawGoldRing,
  drawSpriteFrame,
  preloadArcadeAssets,
  spawnBurst,
  updateAndDrawParticles,
  type LoadedArcadeAssets,
} from './spriteCanvas';

interface DropItem {
  x: number;
  y: number;
  vy: number;
  kind: 'ring' | 'emblem' | 'hazard';
}

const W = 720;
const H = 340;
const FLOOR_Y = 304;

export function RingCatchGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');
  const keysRef = useRef({ left: false, right: false });

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hero, setHero] = useState<'sonic' | 'shadow'>('sonic');
  const heroRef = useRef<'sonic' | 'shadow'>('sonic');
  heroRef.current = hero;

  const [hudScore, setHudScore] = useState(0);
  const [hudLives, setHudLives] = useState(3);
  const [hudStreak, setHudStreak] = useState(0);

  const stateRef = useRef({
    px: W / 2,
    facing: 'right' as 'left' | 'right',
    moving: false,
    pointerMoveTimer: 0,
    score: 0,
    lives: 3,
    streak: 0,
    elapsed: 0,
    spawnTimer: 0.55,
    drops: [] as DropItem[],
    particles: createParticlePool(72),
  });

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.px = W / 2;
    s.score = 0;
    s.lives = 3;
    s.streak = 0;
    s.elapsed = 0;
    s.spawnTimer = 0.5;
    s.drops = [];
    s.particles.forEach((p) => (p.active = false));
    phaseRef.current = 'playing';
    setPhase('playing');
    setHudScore(0);
    setHudLives(3);
    setHudStreak(0);
    playRetroSfx('select', true, 0.45);
  }, []);

  useEffect(() => {
    preloadArcadeAssets().then((assets) => {
      assetsRef.current = assets;
    });
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
    };
    const clear = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;
      const s = stateRef.current;
      s.elapsed += dt;

      if (phaseRef.current === 'playing') {
        const dir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        if (dir !== 0) {
          s.moving = true;
          s.pointerMoveTimer = 0;
          s.facing = dir > 0 ? 'right' : 'left';
          s.px = Math.max(36, Math.min(W - 36, s.px + dir * 460 * dt));
        } else if (s.pointerMoveTimer > 0) {
          s.pointerMoveTimer = Math.max(0, s.pointerMoveTimer - dt);
          s.moving = s.pointerMoveTimer > 0;
        } else {
          s.moving = false;
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const r = Math.random();
          const kind: DropItem['kind'] = r > 0.88 ? 'emblem' : r > 0.68 ? 'hazard' : 'ring';
          s.drops.push({
            x: 34 + Math.random() * (W - 68),
            y: -18,
            vy: 190 + s.elapsed * 4.5 + Math.random() * 85,
            kind,
          });
          s.spawnTimer = Math.max(0.28, 0.72 - s.elapsed * 0.008);
        }

        const nextDrops: DropItem[] = [];
        for (const d of s.drops) {
          d.y += d.vy * dt;
          if (circlesOverlap(s.px, FLOOR_Y - 28, 30, d.x, d.y, 14)) {
            if (d.kind === 'hazard') {
              s.lives -= 1;
              s.streak = 0;
              spawnBurst(s.particles, d.x, d.y, '#DC2626', 14, 190);
              playRetroSfx('bumper', true, 0.6);
              setHudLives(s.lives);
              setHudStreak(0);
              if (s.lives <= 0) {
                phaseRef.current = 'over';
                setPhase('over');
              }
            } else {
              s.streak += 1;
              const mult = computeComboMultiplier(s.streak);
              const pts = (d.kind === 'emblem' ? 60 : 15) * mult;
              s.score += pts;
              spawnBurst(s.particles, d.x, d.y, d.kind === 'emblem' ? '#0052CC' : '#F59E0B', 9, 140);
              playRetroSfx(d.kind === 'emblem' ? 'emerald' : 'ring', true, 0.42);
              setHudScore(s.score);
              setHudStreak(s.streak);
            }
            continue;
          }
          if (d.y < H + 30) nextDrops.push(d);
        }
        s.drops = nextDrops;
      }

      // Draw 16-bit emerald coastal stage
      ctx.imageSmoothingEnabled = false;
      const assets = assetsRef.current;
      if (assets?.images.emeraldSkyBg) {
        ctx.drawImage(assets.images.emeraldSkyBg, 0, 0, W, FLOOR_Y + 6);
      } else {
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(0, 0, W, FLOOR_Y);
      }
      // Classic 16-bit checkered turf ground
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(0, FLOOR_Y - 2, W, 7);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(0, FLOOR_Y - 2, W, 3);
      for (let x = 0; x < W; x += 18) {
        for (let row = 0; row < 2; row += 1) {
          const dark = (Math.floor(x / 18) + row) % 2 === 0;
          ctx.fillStyle = dark ? '#78350F' : '#B45309';
          ctx.fillRect(x, FLOOR_Y + 5 + row * 16, 18, 16);
        }
      }
      for (const d of s.drops) {
        if (d.kind === 'ring') {
          drawGoldRing(ctx, d.x, d.y, 12, s.elapsed * 5 + d.x * 0.03);
        } else if (d.kind === 'emblem' && assets?.images.emblem) {
          ctx.drawImage(assets.images.emblem, d.x - 16, d.y - 16, 32, 32);
        } else if (d.kind === 'hazard') {
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(d.x, d.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#7F1D1D';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }

      if (assets) {
        const isSonic = heroRef.current === 'sonic';
        const sheet = s.moving
          ? isSonic
            ? 'sonic3dSideRun'
            : 'shadow3dSideRun'
          : isSonic
            ? 'sonic3dSideIdle'
            : 'shadow3dSideIdle';
        const scale = isSonic ? (s.moving ? 0.62 : 0.56) : 1.44;
        drawSpriteFrame(ctx, assets, sheet, s.elapsed * (isSonic ? 10 : 12), s.px, FLOOR_Y, scale, s.facing);
      }

      updateAndDrawParticles(ctx, s.particles, dt, 260);
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Score</span>
            <strong className="text-[#0B1220] text-lg">{hudScore}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Lives</span>
            <strong className="text-[#DC2626] text-lg">{hudLives}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Combo</span>
            <strong className="text-amber-600 text-lg">×{computeComboMultiplier(hudStreak)}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100">
            {(['sonic', 'shadow'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setHero(c);
                  playRetroSfx('select', true, 0.3);
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  hero === c ? 'bg-white text-[#0B1220] shadow-xs' : 'text-slate-600'
                }`}
              >
                {c === 'sonic' ? 'Sonic' : 'Shadow'}
              </button>
            ))}
          </div>
          {phase === 'playing' && (
            <button
              type="button"
              onClick={startGame}
              className="px-4 py-1.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs font-medium cursor-pointer transition-colors"
            >
              Restart
            </button>
          )}
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white select-none min-h-[220px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            if (phaseRef.current !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width) * W;
            const prev = stateRef.current.px;
            stateRef.current.facing = nx >= prev ? 'right' : 'left';
            stateRef.current.moving = Math.abs(nx - prev) > 1.2;
            stateRef.current.pointerMoveTimer = 0.14;
            stateRef.current.px = Math.max(36, Math.min(W - 36, nx));
          }}
          onPointerMove={(e) => {
            if (phaseRef.current !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width) * W;
            const prev = stateRef.current.px;
            stateRef.current.facing = nx >= prev ? 'right' : 'left';
            stateRef.current.moving = Math.abs(nx - prev) > 1.2;
            stateRef.current.pointerMoveTimer = 0.14;
            stateRef.current.px = Math.max(36, Math.min(W - 36, nx));
          }}
          className="w-full h-auto block cursor-crosshair touch-none"
          data-testid="canvas-ring-catch"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/75 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Ring Catch</p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 mb-3 sm:mb-4">Sweep rings and emblems, dodge red orbs.</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Start Catch
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/84 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Game Over</p>
            <p className="font-mono tabular-nums text-xs sm:text-sm text-slate-700 mt-1 mb-3 sm:mb-4">{hudScore} pts</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
