import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { KEY_ART } from '../../data/soundbreak';
import { computeComboMultiplier } from '../../utils/minigameLogic';

interface TargetNode {
  id: number;
  xPct: number;
  yPct: number;
  kind: 'crimson' | 'gold';
  bornAt: number;
  lifeMs: number;
}

const ROUND_MS = 25000;

export function AimBurstGame() {
  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(ROUND_MS);
  const [targets, setTargets] = useState<TargetNode[]>([]);
  const [clockNow, setClockNow] = useState(0);

  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const nextIdRef = useRef(1);
  const endTimeRef = useRef(0);
  const targetsRef = useRef<TargetNode[]>([]);

  const makeTarget = (now: number): TargetNode => {
    const id = nextIdRef.current++;
    const isGold = Math.random() > 0.72;
    return {
      id,
      xPct: 12 + Math.random() * 76,
      yPct: 18 + Math.random() * 64,
      kind: isGold ? 'gold' : 'crimson',
      bornAt: now,
      lifeMs: isGold ? 1550 : 2100,
    };
  };

  const startGame = useCallback(() => {
    const now = performance.now();
    endTimeRef.current = now + ROUND_MS;
    scoreRef.current = 0;
    streakRef.current = 0;
    const initial = [makeTarget(now), makeTarget(now + 240)];
    targetsRef.current = initial;
    phaseRef.current = 'playing';

    setScore(0);
    setStreak(0);
    setTimeLeftMs(ROUND_MS);
    setClockNow(now);
    setTargets(initial);
    setPhase('playing');
    playRetroSfx('spindash', true, 0.42);
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    let rafId = 0;
    let lastTickUi = 0;

    const tick = (now: number) => {
      if (phaseRef.current !== 'playing') return;
      const remain = Math.max(0, endTimeRef.current - now);

      let expiredAny = false;
      const alive = targetsRef.current.filter((t) => {
        if (now - t.bornAt >= t.lifeMs) {
          expiredAny = true;
          return false;
        }
        return true;
      });
      if (expiredAny) {
        streakRef.current = 0;
        setStreak(0);
      }

      while (alive.length < 3) {
        alive.push(makeTarget(now));
      }
      targetsRef.current = alive;

      if (remain <= 0) {
        phaseRef.current = 'over';
        setTimeLeftMs(0);
        setTargets([]);
        setPhase('over');
        playRetroSfx('emerald', true, 0.48);
        return;
      }

      if (now - lastTickUi > 45) {
        lastTickUi = now;
        setTimeLeftMs(remain);
        setClockNow(now);
        setTargets([...alive]);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase]);

  const handleHit = (id: number, kind: 'crimson' | 'gold', e: React.PointerEvent) => {
    e.stopPropagation();
    if (phaseRef.current !== 'playing') return;
    const now = performance.now();
    const nextStreak = streakRef.current + 1;
    streakRef.current = nextStreak;
    const mult = computeComboMultiplier(nextStreak);
    const pts = (kind === 'gold' ? 30 : 15) * mult;
    scoreRef.current += pts;

    const filtered = targetsRef.current.filter((t) => t.id !== id);
    filtered.push(makeTarget(now));
    targetsRef.current = filtered;

    setScore(scoreRef.current);
    setStreak(nextStreak);
    setTargets([...filtered]);
    playRetroSfx(kind === 'gold' ? 'ring' : 'select', true, 0.42);
  };

  const handleMiss = () => {
    if (phaseRef.current !== 'playing') return;
    if (streakRef.current > 0) {
      streakRef.current = 0;
      setStreak(0);
      playRetroSfx('bumper', true, 0.25);
    }
  };

  const mult = computeComboMultiplier(streak);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Score</span>
            <strong className="text-[#0B1220] text-lg">{score}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Streak</span>
            <strong className="text-[#DC2626] text-lg">
              {streak} ({mult}×)
            </strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Time</span>
            <strong className="text-slate-700 text-lg">{(timeLeftMs / 1000).toFixed(1)}s</strong>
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

      <div
        onPointerDown={handleMiss}
        className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#0B1220] h-[340px] select-none cursor-crosshair"
        data-testid="arena-aim-burst"
      >
        <img
          src={KEY_ART.shadowCity16Bit}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none pixel-art"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[#0B1220]/35"
        />

        {targets.map((t) => {
          const progress = Math.max(0, Math.min(1, (clockNow - t.bornAt) / t.lifeMs));
          const size = Math.round(58 - progress * 26);
          return (
            <button
              key={t.id}
              type="button"
              onPointerDown={(e) => handleHit(t.id, t.kind, e)}
              aria-label={t.kind === 'gold' ? 'Bonus target' : 'Target'}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full cursor-crosshair flex items-center justify-center focus-visible:outline-2 focus-visible:outline-white"
              style={{
                left: `${t.xPct}%`,
                top: `${t.yPct}%`,
                width: `${size}px`,
                height: `${size}px`,
                background:
                  t.kind === 'gold'
                    ? 'radial-gradient(circle, #FEF3C7 0%, #F59E0B 55%, #B45309 100%)'
                    : 'radial-gradient(circle, #FECACA 0%, #DC2626 55%, #7F1D1D 100%)',
                boxShadow:
                  t.kind === 'gold'
                    ? '0 0 0 3px rgba(245, 158, 11, 0.35)'
                    : '0 0 0 3px rgba(220, 38, 38, 0.38)',
              }}
            >
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-white"
              />
            </button>
          );
        })}

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/76 p-4 text-center text-white cursor-default">
            <p className="font-display text-2xl font-extrabold">Aim Burst</p>
            <p className="text-sm text-slate-300 mt-1 mb-4">
              Click targets before they vanish. Gold targets double base points.
            </p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-6 py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Start Rush
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/86 p-4 text-center text-white cursor-default">
            <p className="font-display text-2xl font-extrabold">Rush Complete</p>
            <p className="font-mono tabular-nums text-sm text-slate-300 mt-1 mb-4">{score} pts</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-6 py-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
