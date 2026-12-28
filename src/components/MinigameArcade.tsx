import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Shuffle } from 'lucide-react';
import { playRetroSfx } from '../audio/retroSfx';
import { KEY_ART } from '../data/soundbreak';
import {
  MINIGAME_CATALOG,
  type MinigameCategory,
  type MinigameCharacter,
  type MinigameId,
  type MinigameMeta,
} from '../utils/minigameLogic';
import { CharacterSprite } from './CharacterSprite';
import { RingDashGame } from './minigames/RingDashGame';

const AimBurstGame = lazy(() =>
  import('./minigames/AimBurstGame').then((m) => ({ default: m.AimBurstGame }))
);
const BumperBounceGame = lazy(() =>
  import('./minigames/BumperBounceGame').then((m) => ({ default: m.BumperBounceGame }))
);
const ChaosBlinkGame = lazy(() =>
  import('./minigames/ChaosBlinkGame').then((m) => ({ default: m.ChaosBlinkGame }))
);
const EmeraldMatchGame = lazy(() =>
  import('./minigames/EmeraldMatchGame').then((m) => ({ default: m.EmeraldMatchGame }))
);
const OrbitalDodgeGame = lazy(() =>
  import('./minigames/OrbitalDodgeGame').then((m) => ({ default: m.OrbitalDodgeGame }))
);
const PatternEchoGame = lazy(() =>
  import('./minigames/PatternEchoGame').then((m) => ({ default: m.PatternEchoGame }))
);
const ReflexLockGame = lazy(() =>
  import('./minigames/ReflexLockGame').then((m) => ({ default: m.ReflexLockGame }))
);
const RingCatchGame = lazy(() =>
  import('./minigames/RingCatchGame').then((m) => ({ default: m.RingCatchGame }))
);
const RingFlappyGame = lazy(() =>
  import('./minigames/RingFlappyGame').then((m) => ({ default: m.RingFlappyGame }))
);
const RivalSprintGame = lazy(() =>
  import('./minigames/RivalSprintGame').then((m) => ({ default: m.RivalSprintGame }))
);
const SafeTrailGame = lazy(() =>
  import('./minigames/SafeTrailGame').then((m) => ({ default: m.SafeTrailGame }))
);
const SpeedSliderGame = lazy(() =>
  import('./minigames/SpeedSliderGame').then((m) => ({ default: m.SpeedSliderGame }))
);
const SpindashStrikeGame = lazy(() =>
  import('./minigames/SpindashStrikeGame').then((m) => ({ default: m.SpindashStrikeGame }))
);

type FilterTab = 'all' | MinigameCategory;
type CastFilter = 'all' | MinigameCharacter;

function CardSpritePreview({ game }: { game: MinigameMeta }) {
  if (game.character === 'sonic') {
    const mode =
      game.id === 'bumper-bounce' || game.id === 'ring-flappy'
        ? 'spin'
        : game.id === 'speed-slider'
          ? 'idle'
          : 'run';
    return (
      <CharacterSprite
        character="sonic"
        mode={mode}
        facing="right"
        scale={1.08}
        label={game.title}
      />
    );
  }
  if (game.character === 'shadow') {
    const mode =
      game.id === 'chaos-blink' || game.id === 'orbital-dodge'
        ? 'dash'
        : game.id === 'aim-burst'
          ? 'idle'
          : 'run';
    return (
      <CharacterSprite
        character="shadow"
        mode={mode}
        facing="right"
        scale={1.04}
        label={game.title}
      />
    );
  }
  if (game.id === 'ring-catch') {
    return (
      <div className="flex items-end justify-center gap-2">
        <CharacterSprite character="sonic" mode="run" facing="right" scale={0.94} label="Sonic" />
        <CharacterSprite character="shadow" mode="idle" facing="left" scale={0.9} label="Shadow" />
      </div>
    );
  }
  if (game.id === 'spindash-strike') {
    return (
      <div className="flex items-end justify-center gap-2">
        <CharacterSprite character="sonic" mode="spin" facing="right" scale={0.95} label="Sonic" />
        <CharacterSprite character="shadow" mode="dash" facing="left" scale={0.92} label="Shadow" />
      </div>
    );
  }
  if (game.id === 'rival-sprint') {
    return (
      <div className="flex items-end justify-center gap-2">
        <CharacterSprite character="sonic" mode="run" facing="right" scale={0.94} label="Sonic" />
        <CharacterSprite character="shadow" mode="run" facing="right" scale={0.92} label="Shadow" />
      </div>
    );
  }
  if (game.id === 'safe-trail') {
    return (
      <div className="flex items-end justify-center gap-2">
        <CharacterSprite character="sonic" mode="run" facing="right" scale={0.94} label="Sonic" />
        <CharacterSprite character="shadow" mode="dash" facing="left" scale={0.92} label="Shadow" />
      </div>
    );
  }
  if (game.id === 'pattern-echo') {
    return (
      <div className="flex items-end justify-center gap-2">
        <CharacterSprite character="sonic" mode="spin" facing="right" scale={0.92} label="Sonic" />
        <CharacterSprite character="shadow" mode="idle" facing="left" scale={0.9} label="Shadow" />
      </div>
    );
  }
  return (
    <div className="flex items-end justify-center gap-2">
      <CharacterSprite character="sonic" mode="idle" facing="right" scale={0.92} label="Sonic" />
      <CharacterSprite character="shadow" mode="idle" facing="left" scale={0.9} label="Shadow" />
    </div>
  );
}

function renderActiveMinigame(id: MinigameId) {
  switch (id) {
    case 'ring-dash':
      return <RingDashGame />;
    case 'chaos-blink':
      return <ChaosBlinkGame />;
    case 'ring-catch':
      return <RingCatchGame />;
    case 'spindash-strike':
      return <SpindashStrikeGame />;
    case 'emerald-match':
      return <EmeraldMatchGame />;
    case 'rival-sprint':
      return <RivalSprintGame />;
    case 'bumper-bounce':
      return <BumperBounceGame />;
    case 'reflex-lock':
      return <ReflexLockGame />;
    case 'orbital-dodge':
      return <OrbitalDodgeGame />;
    case 'pattern-echo':
      return <PatternEchoGame />;
    case 'speed-slider':
      return <SpeedSliderGame />;
    case 'ring-flappy':
      return <RingFlappyGame />;
    case 'aim-burst':
      return <AimBurstGame />;
    case 'safe-trail':
      return <SafeTrailGame />;
  }
}

export function MinigameArcade() {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [castFilter, setCastFilter] = useState<CastFilter>('all');
  const [activeId, setActiveId] = useState<MinigameId>('ring-dash');

  const totalGames = MINIGAME_CATALOG.length;

  const activeMeta = useMemo(
    () => MINIGAME_CATALOG.find((g) => g.id === activeId) ?? MINIGAME_CATALOG[0]!,
    [activeId]
  );

  const categoryCounts = useMemo(
    () => ({
      all: MINIGAME_CATALOG.length,
      action: MINIGAME_CATALOG.filter((g) => g.category === 'action').length,
      reflex: MINIGAME_CATALOG.filter((g) => g.category === 'reflex').length,
      memory: MINIGAME_CATALOG.filter((g) => g.category === 'memory').length,
    }),
    []
  );

  const visibleGames = useMemo(
    () =>
      MINIGAME_CATALOG.filter(
        (g) =>
          (filter === 'all' || g.category === filter) &&
          (castFilter === 'all' || g.character === castFilter)
      ),
    [filter, castFilter]
  );

  const handleSelectGame = useCallback((id: MinigameId) => {
    setActiveId(id);
    playRetroSfx('select', true, 0.36);
  }, []);

  const stepGame = useCallback(
    (dir: -1 | 1) => {
      const idx = MINIGAME_CATALOG.findIndex((g) => g.id === activeId);
      const nextIdx = (idx + dir + MINIGAME_CATALOG.length) % MINIGAME_CATALOG.length;
      handleSelectGame(MINIGAME_CATALOG[nextIdx]!.id);
    },
    [activeId, handleSelectGame]
  );

  const handleShufflePick = useCallback(() => {
    const pool = MINIGAME_CATALOG.filter((g) => g.id !== activeId);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) handleSelectGame(pick.id);
  }, [activeId, handleSelectGame]);

  // Bracket keys [ / ] quickly step between minigames
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '[') stepGame(-1);
      else if (e.key === ']') stepGame(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepGame]);

  return (
    <section id="minigames" className="scroll-mt-24 md:scroll-mt-16 border-t border-slate-200/80 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-10 md:py-16 space-y-6">
        {/* Key-Art Arcade Header Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 px-5 py-5 sm:px-8 sm:py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <img
            src={KEY_ART.arcadeBanner}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(96deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.82) 52%, rgba(255,255,255,0.38) 100%)',
            }}
          />

          <div className="relative z-10 space-y-2 max-w-xl">
            <p className="font-mono text-xs text-[#0052CC] tabular-nums">
              {totalGames} Playable Promo Games
            </p>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220] text-balance">
              Soundbreak Minigames
            </h2>
            <p className="text-[15px] leading-relaxed text-slate-600">
              Pick any of the {totalGames} quick 16-bit Sonic and Shadow challenges below and jump straight into the action.
            </p>
          </div>
        </div>

        {/* Category & Cast Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center p-1 rounded-lg bg-slate-100 w-fit"
            role="tablist"
            aria-label="Filter minigames by category"
          >
            {([
              { id: 'all', label: `All ${categoryCounts.all}` },
              { id: 'action', label: `Action ${categoryCounts.action}` },
              { id: 'reflex', label: `Reflex ${categoryCounts.reflex}` },
              { id: 'memory', label: `Puzzle ${categoryCounts.memory}` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => {
                  setFilter(tab.id);
                  playRetroSfx('select', true, 0.28);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                  filter === tab.id
                    ? 'bg-white text-[#0B1220] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1220]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            className="flex flex-wrap items-center p-1 rounded-lg bg-slate-100 w-fit"
            role="group"
            aria-label="Filter minigames by character"
          >
            {([
              { id: 'all', label: 'All Cast' },
              { id: 'sonic', label: 'Sonic' },
              { id: 'shadow', label: 'Shadow' },
              { id: 'duo', label: 'Duo' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={castFilter === tab.id}
                onClick={() => {
                  setCastFilter(tab.id);
                  playRetroSfx('select', true, 0.26);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  castFilter === tab.id
                    ? 'bg-white text-[#0B1220] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1220]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Minigame Cabinet */}
        <div
          className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4"
          data-testid="active-minigame-cabinet"
          data-active-game={activeMeta.id}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono tabular-nums text-[#0052CC] font-semibold">
                  {activeMeta.indexLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">
                  {activeMeta.category === 'memory' ? 'puzzle' : activeMeta.category}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeMeta.controlsHint}</span>
              </div>
              <h3 className="font-display font-bold text-2xl text-[#0B1220]">
                {activeMeta.title}
              </h3>
              <p className="text-sm text-slate-600">{activeMeta.summary}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Shuffle pick minigame"
                onClick={handleShufflePick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 hover:border-slate-300 bg-white text-xs font-medium text-[#0B1220] cursor-pointer transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                aria-label="Previous minigame"
                onClick={() => stepGame(-1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 hover:border-slate-300 bg-white text-xs font-medium text-[#0B1220] cursor-pointer transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                aria-label="Next minigame"
                onClick={() => stepGame(1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 hover:border-slate-300 bg-white text-xs font-medium text-[#0B1220] cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div key={activeMeta.id}>
            <Suspense
              fallback={
                <div className="h-[340px] rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center text-sm text-slate-500">
                  Loading stage...
                </div>
              }
            >
              {renderActiveMinigame(activeMeta.id)}
            </Suspense>
          </div>
        </div>

        {/* 14-Game Selector Grid */}
        {visibleGames.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 py-10 px-6 text-center space-y-3">
            <p className="text-sm text-slate-600">No minigames match this filter combination.</p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setCastFilter('all');
              }}
              className="px-4 py-1.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs font-medium cursor-pointer transition-colors"
            >
              Show All {totalGames}
            </button>
          </div>
        ) : (
          <div
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4"
            data-testid="minigame-grid"
          >
            {visibleGames.map((game) => {
              const isSelected = game.id === activeId;
              const isShadow = game.character === 'shadow';

              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => handleSelectGame(game.id)}
                  aria-pressed={isSelected}
                  className={`text-left rounded-2xl border p-4 flex flex-col gap-3 cursor-pointer transition-all duration-150 hover:-translate-y-0.5 ${
                    isSelected
                      ? isShadow
                        ? 'bg-[#0B1220] border-[#DC2626] text-white shadow-sm'
                        : 'bg-blue-50/50 border-[#0052CC] text-[#0B1220] shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs text-[#0B1220]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span
                      className={
                        isSelected && isShadow
                          ? 'text-red-400'
                          : game.accent === 'crimson'
                            ? 'text-[#DC2626]'
                            : 'text-[#0052CC]'
                      }
                    >
                      {game.indexLabel}
                    </span>
                    <span className="capitalize text-slate-400">
                      {game.category === 'memory' ? 'puzzle' : game.category}
                    </span>
                  </div>

                  <div
                    className={`h-20 rounded-xl flex items-end justify-center pb-2 ${
                      isShadow ? 'bg-[#0B1220]' : 'bg-slate-50'
                    }`}
                  >
                    <CardSpritePreview game={game} />
                  </div>

                  <div className="space-y-0.5">
                    <p className="font-display font-bold text-sm leading-snug truncate">
                      {game.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
