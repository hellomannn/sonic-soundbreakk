import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { getSprintBoostDelta } from '../../utils/minigameLogic';
import {
  drawSpriteFrame,
  preloadArcadeAssets,
  type LoadedArcadeAssets,
} from './spriteCanvas';

const W = 720;
const H = 260;
const START_X = 64;
const FINISH_X = W - 64;

export function RivalSprintGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<LoadedArcadeAssets | null>(null);
  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');

  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [hero, setHero] = useState<'sonic' | 'shadow'>('sonic');
  const heroRef = useRef<'sonic' | 'shadow'>('sonic');
  heroRef.current = hero;

  const [winner, setWinner] = useState<'player' | 'rival' | null>(null);
  const [lastTier, setLastTier] = useState<'perfect' | 'good' | 'miss' | null>(null);
  const [runTime, setRunTime] = useState(0);

  const stateRef = useRef({
    playerPct: 0,
    rivalPct: 0,
    meter: 0.5,
    meterDir: 1,
    elapsed: 0,
    animTime: 0,
    lastHudBucket: -1,
  });

  const startRace = useCallback(() => {
    const s = stateRef.current;
    s.playerPct = 0;
    s.rivalPct = 0;
    s.meter = 0.08;
    s.meterDir = 1;
    s.elapsed = 0;
    s.lastHudBucket = -1;
    setWinner(null);
    setLastTier(null);
    setRunTime(0);
    phaseRef.current = 'playing';
    setPhase('playing');
    playRetroSfx('spindash', true, 0.45);
  }, []);

  const triggerBoost = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const s = stateRef.current;
    const { delta, tier } = getSprintBoostDelta(s.meter);
    s.playerPct = Math.min(100, s.playerPct + delta);
    setLastTier(tier);
    playRetroSfx(tier === 'perfect' ? 'emerald' : tier === 'good' ? 'ring' : 'select', true, 0.38);

    if (s.playerPct >= 100) {
      phaseRef.current = 'over';
      setPhase('over');
      setWinner('player');
      const finalTime = Number(s.elapsed.toFixed(2));
      setRunTime(finalTime);
    }
  }, []);

  useEffect(() => {
    preloadArcadeAssets().then((assets) => {
      assetsRef.current = assets;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && phaseRef.current === 'playing') {
        e.preventDefault();
        if (!e.repeat) triggerBoost();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
      s.animTime += dt;

      if (phaseRef.current === 'playing') {
        s.elapsed += dt;
        const speed = 1.42 + s.elapsed * 0.04;
        s.meter += s.meterDir * speed * dt;
        if (s.meter >= 1) {
          s.meter = 1;
          s.meterDir = -1;
        } else if (s.meter <= 0) {
          s.meter = 0;
          s.meterDir = 1;
        }

        s.rivalPct = Math.min(100, s.rivalPct + (10.4 + Math.sin(s.elapsed * 3) * 1.4) * dt);

        // Throttle React HUD updates to ~15Hz instead of 60Hz
        const bucket = Math.floor(s.elapsed * 15);
        if (bucket !== s.lastHudBucket) {
          s.lastHudBucket = bucket;
          setRunTime(s.elapsed);
        }

        if (s.rivalPct >= 100 && phaseRef.current === 'playing') {
          phaseRef.current = 'over';
          setPhase('over');
          setWinner('rival');
          setRunTime(s.elapsed);
          playRetroSfx('bumper', true, 0.55);
        }
      }

      // Draw split 16-bit dual sprint tracks (Sonic coastal sky vs Shadow night highway)
      ctx.imageSmoothingEnabled = false;
      const assets = assetsRef.current;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);

      if (assets?.images.emeraldSkyBg) {
        ctx.drawImage(assets.images.emeraldSkyBg, 0, 26, W, 94);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(0, 26, W, 94);
      } else {
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(0, 26, W, 94);
      }

      if (assets?.images.shadowCityBg) {
        ctx.drawImage(assets.images.shadowCityBg, 0, 126, W, 94);
        ctx.fillStyle = 'rgba(11,18,32,0.38)';
        ctx.fillRect(0, 126, W, 94);
      } else {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 126, W, 94);
      }

      ctx.fillStyle = '#0B1220';
      ctx.fillRect(0, 120, W, 6);

      for (let y = 26; y < 220; y += 14) {
        const dark = Math.floor(y / 14) % 2 === 0;
        ctx.fillStyle = dark ? '#0B1220' : '#FFFFFF';
        ctx.fillRect(FINISH_X, y, 14, 14);
        ctx.fillStyle = dark ? '#FFFFFF' : '#0B1220';
        ctx.fillRect(FINISH_X + 14, y, 14, 14);
      }

      const trackLen = FINISH_X - START_X - 10;
      const pX = START_X + (s.playerPct / 100) * trackLen;
      const rX = START_X + (s.rivalPct / 100) * trackLen;

      const playerIsSonic = heroRef.current === 'sonic';
      if (assets) {
        const playing = phaseRef.current === 'playing';
        drawSpriteFrame(
          ctx,
          assets,
          playing ? 'sonic3dSideRun' : 'sonic3dSideIdle',
          s.animTime * 11,
          playerIsSonic ? pX : rX,
          104,
          playing ? 0.62 : 0.56,
          'right'
        );
        drawSpriteFrame(
          ctx,
          assets,
          playing ? 'shadow3dSideRun' : 'shadow3dSideIdle',
          s.animTime * 12,
          !playerIsSonic ? pX : rX,
          200,
          1.45,
          'right'
        );
      }

      ctx.font = '600 11px JetBrains Mono, monospace';
      ctx.fillStyle = '#0052CC';
      ctx.fillText(playerIsSonic ? 'YOU · SONIC' : 'RIVAL · SONIC', 16, 52);
      ctx.fillStyle = '#F87171';
      ctx.fillText(!playerIsSonic ? 'YOU · SHADOW' : 'RIVAL · SHADOW', 16, 148);

      const barX = 110;
      const barW = W - 220;
      const barY = 230;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(barX, barY, barW, 14);
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(barX + barW * 0.26, barY, barW * 0.48, 14);
      ctx.fillStyle = '#0052CC';
      ctx.fillRect(barX + barW * 0.4, barY, barW * 0.2, 14);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(barX + s.meter * barW - 3, barY - 4, 6, 22);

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
            <span className="text-xs text-slate-500 mr-2">Time</span>
            <strong className="text-[#0B1220] text-lg">{runTime.toFixed(2)}s</strong>
          </span>
          {lastTier && (
            <span
              className={`text-xs font-semibold ${
                lastTier === 'perfect'
                  ? 'text-[#0052CC]'
                  : lastTier === 'good'
                    ? 'text-emerald-600'
                    : 'text-slate-400'
              }`}
            >
              {lastTier === 'perfect' ? 'Perfect Boost' : lastTier === 'good' ? 'Good Stride' : 'Early/Late'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100">
            {(['sonic', 'shadow'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setHero(c)}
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
              onClick={startRace}
              className="px-4 py-1.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-medium cursor-pointer transition-colors"
            >
              Restart
            </button>
          )}
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white select-none min-h-[215px] sm:min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerBoost();
          }}
          className="w-full h-auto block cursor-pointer touch-none"
          data-testid="canvas-rival-sprint"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/78 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">Rival Sprint</p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 mb-3 sm:mb-4">Hit Space or tap when the needle crosses blue.</p>
            <button
              type="button"
              onClick={startRace}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Start Race
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/86 p-3 sm:p-4 text-center">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1220]">
              {winner === 'player' ? 'Finish First' : 'Rival Won'}
            </p>
            <p className="font-mono tabular-nums text-xs sm:text-sm text-slate-700 mt-1 mb-3 sm:mb-4">
              {winner === 'player' ? `${runTime.toFixed(2)}s clear` : 'Tap inside the blue zone to surge ahead.'}
            </p>
            <button
              type="button"
              onClick={startRace}
              data-start="true"
              className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              Race Again
            </button>
          </div>
        )}
      </div>

      {phase === 'playing' && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={triggerBoost}
            className="px-8 h-11 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Boost Stride
          </button>
        </div>
      )}
    </div>
  );
}
