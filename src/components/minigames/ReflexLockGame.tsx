import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { CharacterSprite } from '../CharacterSprite';

type ReflexState = 'idle' | 'waiting' | 'ready' | 'early' | 'round-result' | 'done';

const TOTAL_ROUNDS = 5;

export function ReflexLockGame() {
  const [state, setState] = useState<ReflexState>('idle');
  const [results, setResults] = useState<number[]>([]);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const startTimeRef = useRef(0);
  const resultsRef = useRef<number[]>([]);
  const stateRef = useRef<ReflexState>('idle');
  stateRef.current = state;
  const timerRef = useRef<number | null>(null);

  const clearWait = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const beginRound = useCallback((resetAll = false) => {
    clearWait();
    if (resetAll) {
      resultsRef.current = [];
      setResults([]);
      setLastMs(null);
    }
    stateRef.current = 'waiting';
    setState('waiting');
    const delay = 1100 + Math.random() * 1900;
    timerRef.current = window.setTimeout(() => {
      startTimeRef.current = performance.now();
      stateRef.current = 'ready';
      setState('ready');
      playRetroSfx('select', true, 0.4);
    }, delay);
  }, []);

  const handleStrike = useCallback(() => {
    const cur = stateRef.current;
    if (cur === 'idle' || cur === 'done') {
      beginRound(true);
      return;
    }
    if (cur === 'waiting') {
      clearWait();
      stateRef.current = 'early';
      setState('early');
      playRetroSfx('bumper', true, 0.45);
      return;
    }
    if (cur === 'early' || cur === 'round-result') {
      beginRound(false);
      return;
    }
    if (cur === 'ready') {
      const elapsed = Math.max(1, Math.round(performance.now() - startTimeRef.current));
      const next = [...resultsRef.current, elapsed];
      resultsRef.current = next;
      setLastMs(elapsed);
      setResults(next);
      playRetroSfx('emerald', true, 0.42);

      if (next.length >= TOTAL_ROUNDS) {
        stateRef.current = 'done';
        setState('done');
      } else {
        stateRef.current = 'round-result';
        setState('round-result');
      }
    }
  }, [beginRound]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const cur = stateRef.current;
        // Never hijack page scrolling while idle or finished
        if (cur === 'idle' || cur === 'done') return;
        e.preventDefault();
        if (!e.repeat) handleStrike();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearWait();
    };
  }, [handleStrike]);

  const avgMs =
    results.length > 0
      ? Math.round(results.reduce((a, b) => a + b, 0) / results.length)
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Round</span>
            <strong className="text-[#0B1220] text-lg">
              {Math.min(TOTAL_ROUNDS, results.length + (state === 'done' ? 0 : 1))}/{TOTAL_ROUNDS}
            </strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Avg</span>
            <strong className="text-[#0052CC] text-lg">{avgMs !== null ? `${avgMs} ms` : '—'}</strong>
          </span>
        </div>
        {(state === 'waiting' || state === 'ready' || state === 'early' || state === 'round-result') && (
          <button
            type="button"
            onClick={() => beginRound(true)}
            className="px-4 py-1.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Restart
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={handleStrike}
        data-start="true"
        className={`w-full min-h-[260px] rounded-2xl border p-8 flex flex-col items-center justify-center gap-4 cursor-pointer transition-colors duration-100 select-none ${
          state === 'ready'
            ? 'bg-[#DC2626] border-[#B91C1C] text-white'
            : state === 'waiting'
              ? 'bg-[#0B1220] border-[#0B1220] text-white'
              : 'bg-slate-50 border-slate-200 text-[#0B1220] hover:border-slate-300'
        }`}
      >
        <CharacterSprite
          character="shadow"
          mode={state === 'ready' ? 'dash' : state === 'waiting' ? 'idle' : 'run'}
          scale={1.85}
          label="Shadow reflex sprite"
        />

        {state === 'idle' && (
          <>
            <p className="font-display text-2xl font-extrabold">Reflex Lock</p>
            <p className="text-sm text-slate-600">Tap here to begin · wait for crimson flash, then strike instantly.</p>
          </>
        )}
        {state === 'waiting' && (
          <p className="font-display text-2xl font-extrabold tracking-tight">Hold Steady...</p>
        )}
        {state === 'ready' && (
          <p className="font-display text-4xl font-extrabold tracking-tight">STRIKE NOW</p>
        )}
        {state === 'early' && (
          <>
            <p className="font-display text-2xl font-extrabold text-[#DC2626]">Too Soon</p>
            <p className="text-sm text-slate-600">Tap to retry this round.</p>
          </>
        )}
        {state === 'round-result' && (
          <>
            <p className="font-mono tabular-nums text-4xl font-extrabold text-[#0052CC]">
              {lastMs} ms
            </p>
            <p className="text-sm text-slate-600">Tap or press Space for the next round.</p>
          </>
        )}
        {state === 'done' && (
          <>
            <p className="font-display text-2xl font-extrabold">Average Reaction</p>
            <p className="font-mono tabular-nums text-4xl font-extrabold text-[#DC2626]">
              {avgMs} ms
            </p>
            <p className="text-sm text-slate-600">Tap to run another 5-round set.</p>
          </>
        )}
      </button>
    </div>
  );
}
