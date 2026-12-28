import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import {
  createParticlePool,
  drawSpriteFrame,
  preloadArcadeAssets,
  spawnBurst,
  updateAndDrawParticles,
  type LoadedArcadeAssets,
} from './spriteCanvas';

interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  color: string;
}

const W = 720;
const H = 360;
const PADDLE_W = 112;
const PADDLE_Y = H - 28;
const BALL_R = 16;

function buildBlocks(): Block[] {
  const blocks: Block[] = [];
  const cols = 9;
  const rows = 4;
  const gap = 8;
  const marginX = 42;
  const bw = (W - marginX * 2 - gap * (cols - 1)) / cols;
  const colors = ['#0B1220', '#DC2626', '#0052CC', '#38BDF8'];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      blocks.push({
        x: marginX + c * (bw + gap),
        y: 42 + r * 28,
        w: bw,
        h: 20,
        hp: r === 0 ? 2 : 1,
        color: colors[r % colors.length]!,
      });
    }
  }
  return blocks;
}

export function BumperBounceGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');
  const keysRef = useRef({ left: false, right: false });

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hudScore, setHudScore] = useState(0);
  const [hudWave, setHudWave] = useState(1);

  const stateRef = useRef({
    px: W / 2,
    bx: W / 2,
    by: PADDLE_Y - 26,
    bvx: 220,
    bvy: -280,
    score: 0,
    wave: 1,
    elapsed: 0,
    blocks: buildBlocks(),
    particles: createParticlePool(72),
  });

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.px = W / 2;
    s.bx = W / 2;
    s.by = PADDLE_Y - 28;
    s.bvx = (Math.random() > 0.5 ? 1 : -1) * 235;
    s.bvy = -295;
    s.score = 0;
    s.wave = 1;
    s.blocks = buildBlocks();
    s.particles.forEach((p) => (p.active = false));
    phaseRef.current = 'playing';
    setPhase('playing');
    setHudScore(0);
    setHudWave(1);
    playRetroSfx('spindash', true, 0.45);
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
          s.px = Math.max(PADDLE_W / 2, Math.min(W - PADDLE_W / 2, s.px + dir * 510 * dt));
        }

        s.bx += s.bvx * dt;
        s.by += s.bvy * dt;

        // Walls
        if (s.bx < BALL_R) {
          s.bx = BALL_R;
          s.bvx = Math.abs(s.bvx);
          playRetroSfx('select', true, 0.2);
        } else if (s.bx > W - BALL_R) {
          s.bx = W - BALL_R;
          s.bvx = -Math.abs(s.bvx);
          playRetroSfx('select', true, 0.2);
        }
        if (s.by < BALL_R) {
          s.by = BALL_R;
          s.bvy = Math.abs(s.bvy);
          playRetroSfx('select', true, 0.2);
        }

        // Paddle collision
        if (
          s.bvy > 0 &&
          s.by + BALL_R >= PADDLE_Y &&
          s.by - BALL_R <= PADDLE_Y + 14 &&
          s.bx >= s.px - PADDLE_W / 2 - 8 &&
          s.bx <= s.px + PADDLE_W / 2 + 8
        ) {
          const offset = (s.bx - s.px) / (PADDLE_W / 2);
          s.by = PADDLE_Y - BALL_R;
          const speed = Math.min(480, Math.hypot(s.bvx, s.bvy) * 1.02);
          s.bvx = offset * speed * 0.85;
          s.bvy = -Math.sqrt(Math.max(12000, speed * speed - s.bvx * s.bvx));
          spawnBurst(s.particles, s.bx, PADDLE_Y, '#0052CC', 7, 110);
          playRetroSfx('jump', true, 0.35);
        }

        // Proper directional brick collision using overlap axis
        for (let i = 0; i < s.blocks.length; i += 1) {
          const b = s.blocks[i]!;
          if (
            s.bx + BALL_R > b.x &&
            s.bx - BALL_R < b.x + b.w &&
            s.by + BALL_R > b.y &&
            s.by - BALL_R < b.y + b.h
          ) {
            const overlapLeft = s.bx + BALL_R - b.x;
            const overlapRight = b.x + b.w - (s.bx - BALL_R);
            const overlapTop = s.by + BALL_R - b.y;
            const overlapBottom = b.y + b.h - (s.by - BALL_R);
            const minX = Math.min(overlapLeft, overlapRight);
            const minY = Math.min(overlapTop, overlapBottom);
            if (minX < minY) {
              s.bvx = -s.bvx;
              s.bx += overlapLeft < overlapRight ? -minX : minX;
            } else {
              s.bvy = -s.bvy;
              s.by += overlapTop < overlapBottom ? -minY : minY;
            }
            b.hp -= 1;
            s.score += b.hp <= 0 ? 30 : 10;
            setHudScore(s.score);
            spawnBurst(s.particles, b.x + b.w / 2, b.y + b.h / 2, b.color, 9, 150);
            playRetroSfx('ring', true, 0.36);
            break;
          }
        }
        s.blocks = s.blocks.filter((b) => b.hp > 0);

        // Wave cleared — cleanly re-center ball above paddle so it never spawns inside bricks
        if (s.blocks.length === 0) {
          s.wave += 1;
          s.score += 120;
          s.blocks = buildBlocks();
          s.by = Math.max(s.by, 190);
          s.bvy = -Math.min(420, Math.abs(s.bvy) * 1.04);
          setHudWave(s.wave);
          setHudScore(s.score);
          playRetroSfx('emerald', true, 0.48);
        }

        if (s.by > H + 30) {
          phaseRef.current = 'over';
          setPhase('over');
          playRetroSfx('bumper', true, 0.6);
        }
      }

      // Draw 16-bit coastal stage backdrop with soft light veil for brick clarity
      ctx.imageSmoothingEnabled = false;
      const assets = assetsRef.current;
      if (assets?.images.emeraldSkyBg) {
        ctx.drawImage(assets.images.emeraldSkyBg, 0, 0, W, H);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);
      }

      for (const b of s.blocks) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 5);
        ctx.fill();
        ctx.strokeStyle = '#0B1220';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (b.hp === 2) {
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(b.x + 6, b.y + 4, b.w - 12, 3);
        }
      }

      ctx.fillStyle = '#0B1220';
      ctx.beginPath();
      ctx.roundRect(s.px - PADDLE_W / 2, PADDLE_Y, PADDLE_W, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#0052CC';
      ctx.fillRect(s.px - PADDLE_W / 2 + 16, PADDLE_Y + 3, PADDLE_W - 32, 3);

      if (assets) {
        drawSpriteFrame(ctx, assets, 'sonic3dBackSpin', s.elapsed * 20, s.bx, s.by + 20, 0.5, 'right');
      } else {
        ctx.fillStyle = '#0052CC';
        ctx.beginPath();
        ctx.arc(s.bx, s.by, BALL_R, 0, Math.PI * 2);
        ctx.fill();
      }

      updateAndDrawParticles(ctx, s.particles, dt, 220);
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const steerToPointer = (clientX: number, rect: DOMRect) => {
    if (phaseRef.current !== 'playing') return;
    const nx = ((clientX - rect.left) / rect.width) * W;
    stateRef.current.px = Math.max(PADDLE_W / 2, Math.min(W - PADDLE_W / 2, nx));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Score</span>
            <strong className="text-[#0B1220] text-lg">{hudScore}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Wave</span>
            <strong className="text-[#0052CC] text-lg">{hudWave}</strong>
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

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white select-none min-h-[220px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerMove={(e) => steerToPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerDown={(e) => steerToPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
          className="w-full h-auto block cursor-ew-resize touch-none"
          data-testid="canvas-bumper-bounce"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/75 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Bumper Bounce</p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 mb-3 sm:mb-4">Keep spinning Sonic airborne and clear every row.</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Launch Ball
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/86 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Dropped Out</p>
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
