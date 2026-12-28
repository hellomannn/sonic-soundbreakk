import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { aabbOverlap, circlesOverlap } from '../../utils/minigameLogic';
import {
  createParticlePool,
  drawGoldRing,
  drawSpriteFrame,
  preloadArcadeAssets,
  spawnBurst,
  updateAndDrawParticles,
  type LoadedArcadeAssets,
} from './spriteCanvas';

interface Gate {
  x: number;
  gapY: number;
  gapH: number;
  w: number;
  passed: boolean;
  ringTaken: boolean;
}

const W = 720;
const H = 320;
const PLAYER_X = 160;
const GRAVITY = 960;
const BOOST_VY = -345;

export function RingFlappyGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hudScore, setHudScore] = useState(0);
  const [hudRings, setHudRings] = useState(0);

  const stateRef = useRef({
    py: H * 0.48,
    vy: 0,
    speed: 215,
    spawnTimer: 1.15,
    score: 0,
    rings: 0,
    elapsed: 0,
    bgScroll: 0,
    gates: [] as Gate[],
    particles: createParticlePool(64),
  });

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.py = H * 0.48;
    s.vy = BOOST_VY * 0.85;
    s.speed = 215;
    s.spawnTimer = 1.1;
    s.score = 0;
    s.rings = 0;
    s.elapsed = 0;
    s.gates = [];
    s.particles.forEach((p) => (p.active = false));
    phaseRef.current = 'playing';
    setPhase('playing');
    setHudScore(0);
    setHudRings(0);
    playRetroSfx('spindash', true, 0.4);
  }, []);

  const triggerBoost = useCallback(() => {
    if (phaseRef.current !== 'playing') {
      startGame();
      return;
    }
    const s = stateRef.current;
    s.vy = BOOST_VY;
    spawnBurst(s.particles, PLAYER_X - 8, s.py + 8, '#38BDF8', 5, 95);
    playRetroSfx('jump', true, 0.38);
  }, [startGame]);

  useEffect(() => {
    preloadArcadeAssets().then((assets) => {
      assetsRef.current = assets;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (e.repeat) return;
        triggerBoost();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerBoost]);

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

      if (phaseRef.current === 'title') {
        s.py = H * 0.5 + Math.sin(s.elapsed * 2.8) * 18;
        s.bgScroll += 75 * dt;
      } else if (phaseRef.current === 'playing') {
        s.speed = Math.min(350, 225 + s.elapsed * 4.2);
        s.bgScroll += s.speed * dt;

        s.vy += GRAVITY * dt;
        s.py += s.vy * dt;

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const gapH = Math.max(108, 138 - s.elapsed * 0.65);
          const minCenter = gapH * 0.5 + 34;
          const maxCenter = H - gapH * 0.5 - 34;
          const gapY = minCenter + Math.random() * Math.max(20, maxCenter - minCenter);
          s.gates.push({
            x: W + 36,
            gapY,
            gapH,
            w: 44,
            passed: false,
            ringTaken: false,
          });
          s.spawnTimer = Math.max(1.22, 1.72 - s.elapsed * 0.01);
        }

        const endRun = () => {
          spawnBurst(s.particles, PLAYER_X, s.py, '#DC2626', 18, 220);
          playRetroSfx('bumper', true, 0.58);
          phaseRef.current = 'over';
          const finalScore = Math.round(s.score);
          setPhase('over');
          setHudScore(finalScore);
          setHudRings(s.rings);
        };

        if (s.py < 18 || s.py > H - 14) {
          endRun();
        } else {
          const pLeft = PLAYER_X - 15;
          const pTop = s.py - 16;
          const pSize = 30;

          for (const g of s.gates) {
            g.x -= s.speed * dt;
            const topH = g.gapY - g.gapH * 0.5;
            const botY = g.gapY + g.gapH * 0.5;

            if (!g.ringTaken && circlesOverlap(PLAYER_X, s.py, 22, g.x + g.w * 0.5, g.gapY, 13)) {
              g.ringTaken = true;
              s.rings += 1;
              s.score += 25;
              spawnBurst(s.particles, g.x + g.w * 0.5, g.gapY, '#F59E0B', 9, 145);
              playRetroSfx('ring', true, 0.42);
              setHudRings(s.rings);
              setHudScore(Math.round(s.score));
            }

            if (!g.passed && g.x + g.w < PLAYER_X) {
              g.passed = true;
              s.score += 10;
              setHudScore(Math.round(s.score));
            }

            if (
              aabbOverlap(pLeft, pTop, pSize, pSize, g.x, 0, g.w, topH, 3) ||
              aabbOverlap(pLeft, pTop, pSize, pSize, g.x, botY, g.w, H - botY, 3)
            ) {
              endRun();
              break;
            }
          }
          s.gates = s.gates.filter((g) => g.x + g.w > -50);
        }
      }

      // Draw scrolling 16-bit coastal sky backdrop
      ctx.imageSmoothingEnabled = false;
      const assets = assetsRef.current;
      if (assets?.images.emeraldSkyBg) {
        const bgOff = Math.floor((s.bgScroll * 0.25) % W);
        ctx.drawImage(assets.images.emeraldSkyBg, -bgOff, 0, W, H);
        ctx.drawImage(assets.images.emeraldSkyBg, W - bgOff, 0, W, H);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#38BDF8');
        grad.addColorStop(1, '#EFF6FF');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Gates + center golden ring
      for (const g of s.gates) {
        const topH = Math.max(0, g.gapY - g.gapH * 0.5);
        const botY = g.gapY + g.gapH * 0.5;
        ctx.fillStyle = '#0B1220';
        ctx.fillRect(g.x, 0, g.w, topH);
        ctx.fillRect(g.x, botY, g.w, H - botY);

        ctx.fillStyle = '#0052CC';
        ctx.fillRect(g.x - 3, topH - 10, g.w + 6, 10);
        ctx.fillRect(g.x - 3, botY, g.w + 6, 10);

        if (!g.ringTaken) {
          drawGoldRing(ctx, g.x + g.w * 0.5, g.gapY, 12, s.elapsed * 5 + g.x * 0.02);
        }
      }

      // Top & bottom trim lines
      ctx.fillStyle = '#0052CC';
      ctx.fillRect(0, 0, W, 3);
      ctx.fillRect(0, H - 3, W, 3);

      // Sonic spin/run sprite
      if (assets) {
        const playing = phaseRef.current === 'playing';
        drawSpriteFrame(
          ctx,
          assets,
          playing ? 'sonic3dBackSpin' : 'sonic3dSideRun',
          s.elapsed * (playing ? 20 : 10),
          PLAYER_X,
          s.py + 22,
          playing ? 0.56 : 0.52,
          'right'
        );
      }

      updateAndDrawParticles(ctx, s.particles, dt, 280);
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
            <span className="text-xs text-slate-500 mr-2">Rings</span>
            <strong className="text-amber-600 text-lg">{hudRings}</strong>
          </span>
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

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-sky-100 select-none min-h-[210px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerBoost();
          }}
          className="w-full h-auto block cursor-pointer touch-none"
          data-testid="canvas-ring-flappy"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/75 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Ring Glide</p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 mb-3 sm:mb-4">Tap or press Space to boost between gates and snag rings.</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Launch Glide
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/84 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Gate Impact</p>
            <p className="font-mono tabular-nums text-xs sm:text-sm text-slate-700 mt-1 mb-3 sm:mb-4">
              {hudScore} pts · {hudRings} rings
            </p>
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
