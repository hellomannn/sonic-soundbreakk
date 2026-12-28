import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { PROCESSED_ASSETS } from '../../data/soundbreak';
import {
  createSolvableSlider,
  getAdjacentSliderMoves,
  isSliderSolved,
} from '../../utils/minigameLogic';

export function SpeedSliderGame() {
  const [phase, setPhase] = useState<'title' | 'playing' | 'over'>('title');
  const [tiles, setTiles] = useState<number[]>(() => [1, 2, 3, 4, 5, 6, 7, 8, 0]);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const phaseRef = useRef<'title' | 'playing' | 'over'>('title');
  const tilesRef = useRef<number[]>(tiles);
  const movesRef = useRef(0);

  const startGame = useCallback(() => {
    const fresh = createSolvableSlider(48);
    tilesRef.current = fresh;
    movesRef.current = 0;
    phaseRef.current = 'playing';
    setTiles(fresh);
    setMoves(0);
    setElapsedSec(0);
    setPhase('playing');
    playRetroSfx('select', true, 0.42);
  }, []);

  const attemptSlide = useCallback((tileIndex: number) => {
    if (phaseRef.current !== 'playing') return;
    const current = tilesRef.current;
    const emptyIdx = current.indexOf(0);
    if (emptyIdx === -1) return;
    const valid = getAdjacentSliderMoves(emptyIdx);
    if (!valid.includes(tileIndex)) return;

    const next = [...current];
    [next[emptyIdx], next[tileIndex]] = [next[tileIndex]!, next[emptyIdx]!];
    const nextMoves = movesRef.current + 1;
    tilesRef.current = next;
    movesRef.current = nextMoves;
    setTiles(next);
    setMoves(nextMoves);

    if (isSliderSolved(next)) {
      phaseRef.current = 'over';
      setPhase('over');
      playRetroSfx('emerald', true, 0.55);
    } else {
      playRetroSfx('ring', true, 0.25);
    }
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      const emptyIdx = tilesRef.current.indexOf(0);
      if (emptyIdx === -1) return;
      const row = Math.floor(emptyIdx / 3);
      const col = emptyIdx % 3;
      let targetIdx = -1;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (row < 2) targetIdx = emptyIdx + 3;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        if (row > 0) targetIdx = emptyIdx - 3;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (col < 2) targetIdx = emptyIdx + 1;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (col > 0) targetIdx = emptyIdx - 1;
      }
      if (targetIdx !== -1) attemptSlide(targetIdx);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attemptSlide]);

  const emptyIdx = tiles.indexOf(0);
  const movableSet = new Set(phase === 'playing' ? getAdjacentSliderMoves(emptyIdx) : []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Moves</span>
            <strong className="text-[#0B1220] text-lg">{moves}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Time</span>
            <strong className="text-slate-700 text-lg">{elapsedSec}s</strong>
          </span>
        </div>
        {phase === 'playing' && (
          <button
            type="button"
            onClick={startGame}
            className="px-4 py-1.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Shuffle
          </button>
        )}
      </div>

      <div className="relative rounded-2xl border border-slate-200 bg-slate-50/90 p-6 sm:p-8 flex flex-col items-center justify-center min-h-[320px] select-none overflow-hidden">
        <div
          className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-[288px] aspect-square"
          data-testid="grid-speed-slider"
        >
          {tiles.map((value, idx) => {
            if (value === 0) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="rounded-2xl border border-dashed border-slate-300 bg-white/50 flex items-center justify-center"
                >
                  <img
                    src={PROCESSED_ASSETS.emblem}
                    alt=""
                    aria-hidden="true"
                    className="w-8 h-8 object-contain opacity-20"
                  />
                </div>
              );
            }
            const isCorrect = value === idx + 1;
            const canMove = movableSet.has(idx);
            return (
              <button
                key={value}
                type="button"
                onClick={() => attemptSlide(idx)}
                disabled={phase !== 'playing' || !canMove}
                className={`rounded-2xl border font-display font-extrabold text-3xl tabular-nums flex flex-col items-center justify-center transition-all duration-150 ${
                  isCorrect
                    ? 'bg-[#0052CC] border-[#0052CC] text-white shadow-sm'
                    : 'bg-white border-slate-200 text-[#0B1220] shadow-xs'
                } ${
                  canMove
                    ? 'cursor-pointer hover:-translate-y-0.5 hover:border-[#0052CC]'
                    : 'cursor-default'
                }`}
              >
                <span>{value}</span>
                <span
                  aria-hidden="true"
                  className={`mt-1 w-4 h-[2px] rounded-full ${
                    isCorrect ? 'bg-amber-300' : 'bg-slate-200'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-500 mt-4">
          Goal: arrange 1–8 across rows left-to-right.
        </p>

        {phase === 'title' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/82 p-4 text-center">
            <p className="font-display text-2xl font-extrabold text-[#0B1220]">Speed Slider</p>
            <p className="text-sm text-slate-600 mt-1 mb-4 max-w-xs">
              Unscramble the 3×3 board in the fewest slides possible.
            </p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-6 py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Scramble Board
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/86 p-4 text-center">
            <p className="font-display text-2xl font-extrabold text-[#0B1220]">Board Solved</p>
            <p className="font-mono tabular-nums text-sm text-slate-700 mt-1 mb-4">
              {moves} moves · {elapsedSec}s
            </p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-6 py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
