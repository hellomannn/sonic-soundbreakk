import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { playRetroSfx } from '../../audio/retroSfx';
import { aabbOverlap } from '../../utils/minigameLogic';
import {
  createParticlePool,
  drawGoldRing,
  drawSpriteFrame,
  preloadArcadeAssets,
  spawnBurst,
  updateAndDrawParticles,
  type LoadedArcadeAssets,
} from './spriteCanvas';

interface EnergyBar {
  x: number;
  w: number;
}

interface LaneDef {
  row: number; // 1..5
  speed: number; // signed px/s
  bars: EnergyBar[];
  color: string;
}

const W = 720;
const H = 350;
const ROWS = 7; // row 0 goal, rows 1..5 energy lanes, row 6 start
const ROW_H = H / ROWS; // 50px

function buildLanes(level: number): LaneDef[] {
  const boost = 1 + (level - 1) * 0.14;
  return [
    {
      row: 1,
      speed: 145 * boost,
      color: '#DC2626',
      bars: [{ x: 60, w: 120 }, { x: 340, w: 110 }, { x: 580, w: 95 }],
    },
    {
      row: 2,
      speed: -120 * boost,
      color: '#0052CC',
      bars: [{ x: 90, w: 140 }, { x: 430, w: 140 }],
    },
    {
      row: 3,
      speed: 175 * boost,
      color: '#0B1220',
      bars: [{ x: 20, w: 95 }, { x: 260, w: 95 }, { x: 500, w: 95 }],
    },
    {
      row: 4,
      speed: -150 * boost,
      color: '#DC2626',
      bars: [{ x: 140, w: 115 }, { x: 440, w: 120 }],
    },
    {
      row: 5,
      speed: 115 * boost,
      color: '#0052CC',
      bars: [{ x: 40, w: 130 }, { x: 360, w: 130 }],
    },
  ];
}

export function SafeTrailGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hero, setHero] = useState<'sonic' | 'shadow'>('sonic');
  const heroRef = useRef<'sonic' | 'shadow'>('sonic');
  heroRef.current = hero;

  const [hudScore, setHudScore] = useState(0);
  const [hudLevel, setHudLevel] = useState(1);

  const stateRef = useRef({
    px: W * 0.5,
    row: 6,
    facing: 'right' as 'left' | 'right',
    score: 0,
    level: 1,
    elapsed: 0,
    lanes: buildLanes(1),
    particles: createParticlePool(64),
  });

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.px = W * 0.5;
    s.row = 6;
    s.score = 0;
    s.level = 1;
    s.elapsed = 0;
    s.lanes = buildLanes(1);
    s.particles.forEach((p) => (p.active = false));
    phaseRef.current = 'playing';
    setPhase('playing');
    setHudScore(0);
    setHudLevel(1);
    playRetroSfx('spindash', true, 0.42);
  }, []);

  const stepMove = useCallback((dx: number, dr: number) => {
    if (phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    if (dx !== 0) {
      s.px = Math.max(28, Math.min(W - 28, s.px + dx * 48));
      s.facing = dx > 0 ? 'right' : 'left';
    }
    if (dr !== 0) {
      s.row = Math.max(0, Math.min(6, s.row + dr));
      if (dr < 0 && s.row > 0) {
        s.score += 10;
        setHudScore(s.score);
      }
    }
    playRetroSfx('select', true, 0.22);

    if (s.row === 0) {
      s.score += 100 * s.level;
      s.level += 1;
      s.row = 6;
      s.lanes = buildLanes(s.level);
      spawnBurst(s.particles, s.px, ROW_H * 0.5, '#F59E0B', 18, 220);
      playRetroSfx('emerald', true, 0.52);
      setHudScore(s.score);
      setHudLevel(s.level);
    }
  }, []);

  useEffect(() => {
    preloadArcadeAssets().then((assets) => {
      assetsRef.current = assets;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        stepMove(0, -1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        stepMove(0, 1);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        stepMove(-1, 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        stepMove(1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepMove]);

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

      // Move sweeping lane bars
      for (const lane of s.lanes) {
        const mult = phaseRef.current === 'playing' ? 1 : 0.45;
        for (const bar of lane.bars) {
          bar.x += lane.speed * mult * dt;
          if (lane.speed > 0 && bar.x > W + 24) bar.x = -bar.w - 24;
          if (lane.speed < 0 && bar.x + bar.w < -24) bar.x = W + 24;
        }
      }

      if (phaseRef.current === 'playing') {
        const py = s.row * ROW_H + 9;
        const activeLane = s.lanes.find((l) => l.row === s.row);
        if (activeLane) {
          const ly = activeLane.row * ROW_H + 11;
          for (const bar of activeLane.bars) {
            if (aabbOverlap(s.px - 14, py, 28, 32, bar.x, ly, bar.w, ROW_H - 22, 3)) {
              spawnBurst(s.particles, s.px, py + 16, '#DC2626', 18, 210);
              playRetroSfx('bumper', true, 0.58);
              phaseRef.current = 'over';
              setPhase('over');
              break;
            }
          }
        }
      }

      // Draw board
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      // Goal zone (row 0)
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(0, 0, W, ROW_H);
      drawGoldRing(ctx, W * 0.5, ROW_H * 0.5, 13, s.elapsed * 4.5);

      // Start safe zone (row 6)
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 6 * ROW_H, W, ROW_H);

      // Energy lane bands
      for (const lane of s.lanes) {
        const y = lane.row * ROW_H;
        ctx.fillStyle = lane.row % 2 === 0 ? '#F1F5F9' : '#FFFFFF';
        ctx.fillRect(0, y, W, ROW_H);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();

        for (const bar of lane.bars) {
          ctx.fillStyle = lane.color;
          ctx.beginPath();
          ctx.roundRect(bar.x, y + 11, bar.w, ROW_H - 22, 7);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(bar.x + 10, y + 15, Math.max(8, bar.w - 20), 4);
        }
      }

      // Player sprite
      const assets = assetsRef.current;
      if (assets) {
        const isSonic = heroRef.current === 'sonic';
        const sheet = isSonic ? 'sonic3dBackRun' : 'shadow3dBackRun';
        const footY = (s.row + 1) * ROW_H - 4;
        drawSpriteFrame(ctx, assets, sheet, s.elapsed * 11, s.px, footY, isSonic ? 0.42 : 0.98, 'right');
      }

      updateAndDrawParticles(ctx, s.particles, dt, 220);
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Score</span>
            <strong className="text-[#0B1220] text-lg">{hudScore}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Stage</span>
            <strong className="text-slate-700 text-lg">{hudLevel}</strong>
          </span>
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 font-sans">
            {(['sonic', 'shadow'] as const).map((pick) => (
              <button
                key={pick}
                type="button"
                onClick={() => setHero(pick)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer transition-colors ${
                  hero === pick
                    ? 'bg-white text-[#0B1220] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1220]'
                }`}
              >
                {pick}
              </button>
            ))}
          </div>
        </div>
        {phase === 'playing' && (
          <button
            type="button"
            onClick={startGame}
            className="px-4 py-1.5 rounded-full bg-[#0B1220] hover:bg-slate-800 text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Restart
          </button>
        )}
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white select-none min-h-[215px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full h-auto block"
          data-testid="canvas-safe-trail"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/78 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Safe Trail</p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 mb-3 sm:mb-4">
              Hop across five sweeping lanes to reach the golden goal ring.
            </p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#0B1220] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Start Crossing
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/86 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Caught in Lane</p>
            <p className="font-mono tabular-nums text-xs sm:text-sm text-slate-700 mt-1 mb-3 sm:mb-4">
              {hudScore} pts · Stage {hudLevel}
            </p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#0B1220] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      {/* Compact on-screen D-pad for touch/pointer play */}
      <div className="flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => stepMove(-1, 0)}
          disabled={phase !== 'playing'}
          aria-label="Move left"
          className="w-11 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center justify-center text-[#0B1220] cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => stepMove(0, -1)}
          disabled={phase !== 'playing'}
          aria-label="Move up"
          className="w-11 h-11 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => stepMove(0, 1)}
          disabled={phase !== 'playing'}
          aria-label="Move down"
          className="w-11 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center justify-center text-[#0B1220] cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => stepMove(1, 0)}
          disabled={phase !== 'playing'}
          aria-label="Move right"
          className="w-11 h-11 rounded-full border border-slate-200 bg-white hover:border-slate-300 flex items-center justify-center text-[#0B1220] cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
