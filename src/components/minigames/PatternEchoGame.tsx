import { useCallback, useEffect, useRef, useState } from 'react';
import { playRetroSfx, type SfxId } from '../../audio/retroSfx';
import { CharacterSprite } from '../CharacterSprite';

interface PadDef {
  id: number;
  label: string;
  keyHint: string;
  sfx: SfxId;
  idleBg: string;
  activeBg: string;
}

const PADS: PadDef[] = [
  { id: 0, label: 'Cobalt', keyHint: '1', sfx: 'ring', idleBg: 'bg-blue-50 border-blue-200 text-[#0052CC]', activeBg: 'bg-[#0052CC] border-[#003E99] text-white scale-[0.97]' },
  { id: 1, label: 'Crimson', keyHint: '2', sfx: 'spindash', idleBg: 'bg-red-50 border-red-200 text-[#DC2626]', activeBg: 'bg-[#DC2626] border-[#B91C1C] text-white scale-[0.97]' },
  { id: 2, label: 'Gold', keyHint: '3', sfx: 'jump', idleBg: 'bg-amber-50 border-amber-200 text-amber-700', activeBg: 'bg-amber-500 border-amber-600 text-white scale-[0.97]' },
  { id: 3, label: 'Obsidian', keyHint: '4', sfx: 'select', idleBg: 'bg-slate-100 border-slate-300 text-[#0B1220]', activeBg: 'bg-[#0B1220] border-black text-white scale-[0.97]' },
];

export function PatternEchoGame() {
  const [phase, setPhase] = useState<'title' | 'showing' | 'input' | 'over'>('title');
  const [sequence, setSequence] = useState<number[]>([]);
  const [playerStep, setPlayerStep] = useState(0);
  const [litPad, setLitPad] = useState<number>(-1);
  const [level, setLevel] = useState(0);

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const playSequence = useCallback((seq: number[]) => {
    clearTimers();
    setPhase('showing');
    setPlayerStep(0);

    seq.forEach((padId, idx) => {
      const start = window.setTimeout(() => {
        setLitPad(padId);
        playRetroSfx(PADS[padId]!.sfx, true, 0.35);
      }, 420 + idx * 540);
      const off = window.setTimeout(() => {
        setLitPad(-1);
      }, 420 + idx * 540 + 300);
      timersRef.current.push(start, off);
    });

    const done = window.setTimeout(() => {
      setLitPad(-1);
      setPhase('input');
    }, 460 + seq.length * 540);
    timersRef.current.push(done);
  }, []);

  const startGame = useCallback(() => {
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    setLevel(1);
    playSequence(first);
  }, [playSequence]);

  const handlePad = useCallback(
    (padId: number) => {
      if (phase !== 'input') return;
      setLitPad(padId);
      playRetroSfx(PADS[padId]!.sfx, true, 0.38);
      window.setTimeout(() => setLitPad((cur) => (cur === padId ? -1 : cur)), 170);

      if (sequence[playerStep] !== padId) {
        playRetroSfx('bumper', true, 0.55);
        setPhase('over');
        return;
      }

      if (playerStep + 1 >= sequence.length) {
        const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
        setSequence(nextSeq);
        setLevel((l) => l + 1);
        const delay = window.setTimeout(() => playSequence(nextSeq), 420);
        timersRef.current.push(delay);
      } else {
        setPlayerStep((s) => s + 1);
      }
    },
    [phase, sequence, playerStep, playSequence]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') handlePad(0);
      else if (e.key === '2') handlePad(1);
      else if (e.key === '3') handlePad(2);
      else if (e.key === '4') handlePad(3);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimers();
    };
  }, [handlePad]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-6 font-mono tabular-nums">
          <span>
            <span className="text-xs text-slate-500 mr-2">Level</span>
            <strong className="text-[#0B1220] text-lg">{level}</strong>
          </span>
          <span className="text-xs text-slate-500">
            {phase === 'showing' ? 'Watch pattern...' : phase === 'input' ? 'Your turn' : ''}
          </span>
        </div>
        {(phase === 'showing' || phase === 'input') && (
          <button
            type="button"
            onClick={startGame}
            className="px-4 py-1.5 rounded-full bg-[#0B1220] hover:bg-slate-800 text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Restart
          </button>
        )}
      </div>

      <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
          {PADS.map((pad) => {
            const active = litPad === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                disabled={phase !== 'input'}
                onClick={() => handlePad(pad.id)}
                className={`h-28 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 font-display font-bold text-lg cursor-pointer transition-all duration-100 disabled:cursor-default ${
                  active ? pad.activeBg : pad.idleBg
                }`}
              >
                <span>{pad.label}</span>
                <span className="font-mono text-xs opacity-70">Key {pad.keyHint}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-center gap-5">
          <CharacterSprite character="sonic" mode={phase === 'showing' ? 'idle' : 'run'} scale={0.95} />
          <CharacterSprite character="shadow" mode={phase === 'input' ? 'dash' : 'idle'} scale={0.92} />
        </div>

        {phase === 'title' && (
          <div className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center bg-white/82 p-4 text-center">
            <p className="font-display text-2xl font-extrabold text-[#0B1220]">Pattern Echo</p>
            <p className="text-sm text-slate-600 mt-1 mb-4">Memorize the lit pad sequence and echo it back.</p>
            <button
              type="button"
              onClick={startGame}
              data-start="true"
              className="px-6 py-2.5 rounded-full bg-[#0B1220] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Start Pattern
            </button>
          </div>
        )}

        {phase === 'over' && (
          <div className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center bg-white/88 p-4 text-center">
            <p className="font-display text-2xl font-extrabold text-[#0B1220]">Pattern Missed</p>
            <p className="font-mono tabular-nums text-sm text-slate-700 mt-1 mb-4">
              Reached Level {level}
            </p>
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
