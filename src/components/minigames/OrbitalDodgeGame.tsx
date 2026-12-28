import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { circlesOverlap } from '../../utils/minigameLogic';
import {
  createParticlePool,
  drawGoldRing,
  drawSpriteFrame,
  preloadArcadeAssets,
  spawnBurst,
  updateAndDrawParticles,
  type LoadedArcadeAssets,
} from './spriteCanvas';

interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  armTimer: number; // telegraph warning before orb turns lethal
}

const W = 720;
const H = 360;

export function OrbitalDodgeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');
  const keysRef = useRef({ w: false, s: false, a: false, d: false });
  const pointerTarget = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hudScore, setHudScore] = useState(0);

  const stateRef = useRef({
    px: W / 2,
    py: H / 2,
    facing: 'right' as 'left' | 'right',
    ringX: W * 0.25,
    ringY: H * 0.5,
    score: 0,
    elapsed: 0,
    orbTimer: 2.2,
    orbs: [] as Orb[],
    particles: createParticlePool(64),
  });

  const spawnOrb = (s: typeof stateRef.current) => {
    let x = 24;
    let y = 24;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) {
        x = 24 + Math.random() * (W - 48);
        y = 22;
      } else if (edge === 1) {
        x = W - 22;
        y = 24 + Math.random() * (H - 48);
      } else if (edge === 2) {
        x = 24 + Math.random() * (W - 48);
        y = H - 22;
      } else {
        x = 22;
        y = 24 + Math.random() * (H - 48);
      }
      if (Math.hypot(x - s.px, y - (s.py - 18)) > 115) break;
    }
    const angle = Math.atan2(s.py - y, s.px - x) + (Math.random() - 0.5) * 0.45;
    const speed = 135 + Math.random() * 90 + s.elapsed * 2.5;
    s.orbs.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 12,
      armTimer: 0.55,
    });
  };

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.px = W / 2;
    s.py = H / 2;
    s.score = 0;
    s.elapsed = 0;
    s.orbTimer = 2.1;
    s.orbs = [];
    s.ringX = 140 + Math.random() * (W - 280);
    s.ringY = 70 + Math.random() * (H - 140);
    pointerTarget.current = null;
    s.particles.forEach((p) => (p.active = false));
    spawnOrb(s);
    spawnOrb(s);
    phaseRef.current = 'playing';
    setPhase('playing');
    setHudScore(0);
    playRetroSfx('spindash', true, 0.45);
  }, []);

  useEffect(() => {
    preloadArcadeAssets().then((assets) => {
      assetsRef.current = assets;
    });
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        keysRef.current.w = true;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        keysRef.current.s = true;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.a = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.d = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keysRef.current.w = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.s = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.a = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.d = false;
    };
    const clear = () => {
      keysRef.current.w = false;
      keysRef.current.s = false;
      keysRef.current.a = false;
      keysRef.current.d = false;
      pointerTarget.current = null;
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
    let lastScore = -1;

    const frame = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;
      const s = stateRef.current;
      s.elapsed += dt;

      if (phaseRef.current === 'playing') {
        const kx = (keysRef.current.d ? 1 : 0) - (keysRef.current.a ? 1 : 0);
        const ky = (keysRef.current.s ? 1 : 0) - (keysRef.current.w ? 1 : 0);
        if (kx !== 0 || ky !== 0) {
          pointerTarget.current = null;
          const len = Math.hypot(kx, ky);
          s.px += (kx / len) * 290 * dt;
          s.py += (ky / len) * 290 * dt;
          if (kx !== 0) s.facing = kx > 0 ? 'right' : 'left';
        } else if (pointerTarget.current) {
          const dx = pointerTarget.current.x - s.px;
          const dy = pointerTarget.current.y - s.py;
          const dist = Math.hypot(dx, dy);
          if (dist > 4) {
            const step = Math.min(dist, 300 * dt);
            s.px += (dx / dist) * step;
            s.py += (dy / dist) * step;
            if (Math.abs(dx) > 2) s.facing = dx > 0 ? 'right' : 'left';
          }
        }
        s.px = Math.max(26, Math.min(W - 26, s.px));
        s.py = Math.max(30, Math.min(H - 22, s.py));

        if (circlesOverlap(s.px, s.py - 18, 22, s.ringX, s.ringY, 14)) {
          s.score += 50;
          spawnBurst(s.particles, s.ringX, s.ringY, '#F59E0B', 11, 160);
          playRetroSfx('ring', true, 0.42);
          s.ringX = 60 + Math.random() * (W - 120);
          s.ringY = 60 + Math.random() * (H - 120);
        }

        s.orbTimer -= dt;
        if (s.orbTimer <= 0 && s.orbs.length < 11) {
          spawnOrb(s);
          s.orbTimer = 2.6;
        }

        for (const o of s.orbs) {
          if (o.armTimer > 0) {
            o.armTimer = Math.max(0, o.armTimer - dt);
            continue;
          }
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          if (o.x < o.r) {
            o.x = o.r;
            o.vx = Math.abs(o.vx);
          } else if (o.x > W - o.r) {
            o.x = W - o.r;
            o.vx = -Math.abs(o.vx);
          }
          if (o.y < o.r) {
            o.y = o.r;
            o.vy = Math.abs(o.vy);
          } else if (o.y > H - o.r) {
            o.y = H - o.r;
            o.vy = -Math.abs(o.vy);
          }
          if (circlesOverlap(s.px, s.py - 18, 16, o.x, o.y, o.r)) {
            spawnBurst(s.particles, s.px, s.py - 18, '#DC2626', 20, 230);
            playRetroSfx('bumper', true, 0.6);
            phaseRef.current = 'over';
            const finalScore = Math.round(s.score);
            setPhase('over');
            setHudScore(finalScore);
            break;
          }
        }

        if (phaseRef.current === 'playing') {
          s.score += dt * 10;
          const r = Math.round(s.score);
          if (r !== lastScore) {
            lastScore = r;
            setHudScore(r);
          }
        }
      }

      // Draw 16-bit Shadow night-city arena
      ctx.imageSmoothingEnabled = false;
      const assets = assetsRef.current;
      if (assets?.images.shadowCityBg) {
        ctx.drawImage(assets.images.shadowCityBg, 0, 0, W, H);
        ctx.fillStyle = 'rgba(11, 18, 32, 0.45)';
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = '#0B1220';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 165, 0, Math.PI * 2);
      ctx.stroke();

      drawGoldRing(ctx, s.ringX, s.ringY, 12, s.elapsed * 5);

      for (const o of s.orbs) {
        if (o.armTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r + 6 + o.armTimer * 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FECACA';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (assets) {
        drawSpriteFrame(
          ctx,
          assets,
          phaseRef.current === 'playing' ? 'shadow3dSideRun' : 'shadow3dSideIdle',
          s.elapsed * 12,
          s.px,
          s.py,
          1.25,
          s.facing
        );
      }

      updateAndDrawParticles(ctx, s.particles, dt, 0);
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

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#0B1220] select-none min-h-[220px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            if (phaseRef.current !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            pointerTarget.current = {
              x: ((e.clientX - rect.left) / rect.width) * W,
              y: ((e.clientY - rect.top) / rect.height) * H + 16,
            };
          }}
          onPointerMove={(e) => {
            if (phaseRef.current !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            pointerTarget.current = {
              x: ((e.clientX - rect.left) / rect.width) * W,
              y: ((e.clientY - rect.top) / rect.height) * H + 16,
            };
          }}
          className="w-full h-auto block cursor-crosshair touch-none"
          data-testid="canvas-orbital-dodge"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/70 p-3 sm:p-4 text-center text-white">
            <p className="font-display text-xl sm:text-2xl font-extrabold">Orbital Dodge</p>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 mb-3 sm:mb-4">Glide with WASD or tap/drag, grab rings, dodge spheres.</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Enter Arena
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/84 p-3 sm:p-4 text-center text-white">
            <p className="font-display text-xl sm:text-2xl font-extrabold">Hit in Orbit</p>
            <p className="font-mono tabular-nums text-xs sm:text-sm text-slate-300 mt-1 mb-3 sm:mb-4">{hudScore} pts</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
