import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx } from '../../audio/retroSfx';
import { PROCESSED_ASSETS } from '../../data/soundbreak';
import { createMatchDeck } from '../../utils/minigameLogic';
import { CharacterSprite } from '../CharacterSprite';

function renderCardFace(token: string) {
  switch (token) {
    case 'sonic-idle':
      return <CharacterSprite character="sonic" mode="idle" scale={1.08} label="Sonic idle" />;
    case 'sonic-run':
      return <CharacterSprite character="sonic" mode="run" scale={1.08} label="Sonic run" />;
    case 'sonic-spin':
      return <CharacterSprite character="sonic" mode="spin" scale={1.08} label="Sonic spin" />;
    case 'shadow-idle':
      return <CharacterSprite character="shadow" mode="idle" scale={1.04} label="Shadow idle" />;
    case 'shadow-run':
      return <CharacterSprite character="shadow" mode="run" scale={1.04} label="Shadow run" />;
    case 'shadow-dash':
      return <CharacterSprite character="shadow" mode="dash" scale={1.04} label="Shadow dash" />;
    case 'emblem':
      return (
        <img
          src={PROCESSED_ASSETS.emblem}
          alt="Emblem"
          referrerPolicy="no-referrer"
          className="w-10 h-10 object-contain"
        />
      );
    default:
      return (
        <span
          aria-label="Golden ring"
          className="w-9 h-9 rounded-full border-[5px] border-amber-500 ring-2 ring-amber-200 bg-amber-50 inline-block"
        />
      );
  }
}

export function EmeraldMatchGame() {
  const [deck, setDeck] = useState<string[]>(() => createMatchDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(() => new Set());
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const flipTimerRef = useRef<number | null>(null);

  const clearFlipTimer = () => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearFlipTimer();
  }, []);

  const resetDeck = useCallback(() => {
    clearFlipTimer();
    setDeck(createMatchDeck());
    setFlipped([]);
    setMatched(new Set());
    setMoves(0);
    setLocked(false);
    playRetroSfx('select', true, 0.35);
  }, []);

  const isWon = matched.size === deck.length && deck.length > 0;

  useEffect(() => {
    if (isWon) {
      playRetroSfx('emerald', true, 0.45);
    }
  }, [isWon]);

  const handleFlip = (idx: number) => {
    if (locked || flipped.includes(idx) || matched.has(idx)) return;
    playRetroSfx('select', true, 0.3);
    const next = [...flipped, idx];
    setFlipped(next);

    if (next.length === 2) {
      const [a, b] = next as [number, number];
      setMoves((m) => m + 1);
      setLocked(true);
      clearFlipTimer();
      if (deck[a] === deck[b]) {
        flipTimerRef.current = window.setTimeout(() => {
          flipTimerRef.current = null;
          setMatched((prev) => {
            const copy = new Set(prev);
            copy.add(a);
            copy.add(b);
            return copy;
          });
          setFlipped([]);
          setLocked(false);
          playRetroSfx('ring', true, 0.4);
        }, 280);
      } else {
        flipTimerRef.current = window.setTimeout(() => {
          flipTimerRef.current = null;
          setFlipped([]);
          setLocked(false);
        }, 620);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Moves</span>
            <strong className="text-[#0B1220] text-lg">{moves}</strong>
          </span>
          <span>
            <span className="text-xs text-slate-500 mr-2">Pairs</span>
            <strong className="text-[#0052CC] text-lg">
              {matched.size / 2}/{deck.length / 2}
            </strong>
          </span>
        </div>
        {!isWon && (
          <button
            type="button"
            onClick={resetDeck}
            className="px-4 py-1.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Shuffle Board
          </button>
        )}
      </div>

      <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5 max-w-lg mx-auto">
          {deck.map((token, idx) => {
            const revealed = flipped.includes(idx) || matched.has(idx);
            const isShadowCard = token.startsWith('shadow');
            return (
              <button
                key={idx}
                type="button"
                aria-label={revealed ? `Matched card ${token}` : `Flip card ${idx + 1}`}
                onClick={() => handleFlip(idx)}
                className={`aspect-square rounded-xl border flex items-center justify-center cursor-pointer transition-all duration-150 ${
                  matched.has(idx)
                    ? isShadowCard
                      ? 'bg-[#0B1220] border-[#0B1220] opacity-90'
                      : 'bg-white border-emerald-400'
                    : revealed
                      ? isShadowCard
                        ? 'bg-[#0B1220] border-[#DC2626]'
                        : 'bg-white border-[#0052CC]'
                      : 'bg-white border-slate-200 hover:border-[#0052CC]'
                }`}
              >
                {revealed ? (
                  renderCardFace(token)
                ) : (
                  <span className="font-mono text-xs text-slate-300 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {isWon && (
          <div className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center bg-white/88 p-4 text-center">
            <p className="font-display text-2xl font-extrabold text-[#0B1220]">All Pairs Matched</p>
            <p className="font-mono tabular-nums text-sm text-slate-700 mt-1 mb-4">
              Cleared in {moves} moves
            </p>
            <button
              type="button"
              onClick={resetDeck}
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
