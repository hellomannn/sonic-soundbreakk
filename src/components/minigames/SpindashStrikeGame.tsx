import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { CharacterSprite } from '../CharacterSprite';

type CellKind = 'empty' | 'sonic' | 'shadow' | 'spike';

export function SpindashStrikeGame() {
  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [activeKind, setActiveKind] = useState<CellKind>('empty');
  const [hitFlash, setHitFlash] = useState<number>(-1);
  const [lastGain, setLastGain] = useState<string | null>(null);

  const scoreRef = useRef(0);
  const timeRef = useRef(30);
  const lastIdxRef = useRef(-1);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const flashTimerRef = useRef<number | null>(null);

  const spawnNext = useCallback(() => {
    let nextIdx = Math.floor(Math.random() * 9);
    if (nextIdx === lastIdxRef.current) {
      nextIdx = (nextIdx + 1 + Math.floor(Math.random() * 8)) % 9;
    }
    lastIdxRef.current = nextIdx;
    const roll = Math.random();
    const kind: CellKind = roll > 0.78 ? 'spike' : roll > 0.42 ? 'shadow' : 'sonic';
    setActiveIndex(nextIdx);
    setActiveKind(kind);
  }, []);

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    timeRef.current = 30;
    lastIdxRef.current = -1;
    setScore(0);
    setTimeLeft(30);
    setLastGain(null);
    setHitFlash(-1);
    phaseRef.current = 'playing';
    setPhase('playing');
    spawnNext();
    playRetroSfx('spindash', true, 0.42);
  }, [spawnNext]);

  useEffect(() => {
    if (phase !== 'playing') return;

    const tick = window.setInterval(() => {
      timeRef.current -= 1;
      if (timeRef.current <= 0) {
        timeRef.current = 0;
        phaseRef.current = 'over';
        setTimeLeft(0);
        setPhase('over');
        setActiveIndex(-1);
        setActiveKind('empty');
        playRetroSfx('emerald', true, 0.45);
      } else {
        setTimeLeft(timeRef.current);
      }
    }, 1000);

    const hop = window.setInterval(() => {
      if (phaseRef.current === 'playing') spawnNext();
    }, 840);

    return () => {
      window.clearInterval(tick);
      window.clearInterval(hop);
    };
  }, [phase, spawnNext]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const handleTile = (idx: number) => {
    if (phaseRef.current !== 'playing') return;
    if (idx !== activeIndex || activeKind === 'empty') return;

    if (activeKind === 'spike') {
      scoreRef.current = Math.max(0, scoreRef.current - 25);
      setScore(scoreRef.current);
      setLastGain('−25');
      playRetroSfx('bumper', true, 0.55);
    } else {
      const pts = activeKind === 'shadow' ? 40 : 20;
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setLastGain(`+${pts}`);
      playRetroSfx('ring', true, 0.42);
    }
    setHitFlash(idx);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setHitFlash(-1);
      setLastGain(null);
    }, 180);
    spawnNext();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Score</span>
            <strong className="text-[#0B1220] text-lg">{score}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Time</span>
            <strong className="text-[#DC2626] text-lg">{timeLeft}s</strong>
          </span>
          {lastGain && (
            <span
              className={`text-xs font-bold ${
                lastGain.startsWith('−') ? 'text-[#DC2626]' : 'text-emerald-600'
              }`}
            >
              {lastGain}
            </span>
          )}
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

      <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-7">
        <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-md mx-auto">
          {Array.from({ length: 9 }).map((_, idx) => {
            const isTarget = idx === activeIndex && phase === 'playing';
            const isFlash = idx === hitFlash;
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Grid pad ${idx + 1}${isTarget ? ` ${activeKind}` : ''}`}
                onClick={() => handleTile(idx)}
                className={`aspect-square rounded-2xl border flex items-center justify-center cursor-pointer transition-all duration-100 select-none ${
                  isFlash
                    ? 'scale-95 bg-amber-100 border-amber-400'
                    : isTarget && activeKind === 'shadow'
                      ? 'bg-[#0B1220] border-[#DC2626] shadow-sm'
                      : isTarget && activeKind === 'sonic'
                        ? 'bg-white border-[#0052CC] shadow-sm'
                        : isTarget && activeKind === 'spike'
                          ? 'bg-red-50 border-[#DC2626]'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                {isTarget && activeKind === 'sonic' && (
                  <CharacterSprite character="sonic" mode="spin" scale={1.15} label="Tap Sonic" />
                )}
                {isTarget && activeKind === 'shadow' && (
                  <CharacterSprite character="shadow" mode="dash" scale={1.15} label="Tap Shadow" />
                )}
                {isTarget && activeKind === 'spike' && (
                  <span className="font-display font-extrabold text-[#DC2626] text-2xl">▲</span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-center text-xs text-slate-500 mt-4">
          Sonic +20 · Shadow +40 · Spike −25
        </p>

        {phase === 'title' && (
          <div className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center bg-white/82 p-4 text-center">
            <p className="font-display text-2xl font-extrabold text-[#0B1220]">Spindash Strike</p>
            <p className="text-sm text-slate-600 mt-1 mb-4">Tap Sonic and Shadow as fast as they appear.</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-6 py-2.5 rounded-full bg-[#0B1220] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Start Sprint
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center bg-white/88 p-4 text-center">
            <p className="font-display text-2xl font-extrabold text-[#0B1220]">Time Up</p>
            <p className="font-mono tabular-nums text-sm text-slate-700 mt-1 mb-4">{score} pts</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-6 py-2.5 rounded-full bg-[#0B1220] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
