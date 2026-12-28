import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, Download } from 'lucide-react';
import { KEY_ART, NARRATIVE_BEATS, PROCESSED_ASSETS } from '../data/soundbreak';
import { useHiddenBackgroundLoop } from '../hooks/useHiddenBackgroundLoop';
import { playRetroSfx } from '../audio/retroSfx';
import { ScrollRevealBeat } from './ScrollRevealBeat';
import { CharactersSection } from './CharactersSection';
import { CharacterSprite } from './CharacterSprite';
import { ScrollProgressRail } from './ScrollProgressRail';
import { MinigameArcade } from './MinigameArcade';
import { MediaDownloadSection } from './MediaDownloadSection';
import { PlayerSuggestionsSection } from './PlayerSuggestionsSection';

export default function App() {
  // Purely hidden, silent-UI 24/7 looping playback across all 5 uploaded tracks
  useHiddenBackgroundLoop();

  const handleNavTick = useCallback(() => {
    playRetroSfx('select', true, 0.45);
  }, []);

  const handleBeatEnter = useCallback((beatId: string) => {
    if (beatId === 'beat-5') {
      playRetroSfx('emerald', true, 0.36);
    } else {
      playRetroSfx('select', true, 0.22);
    }
  }, []);

  const [heroRings, setHeroRings] = useState(0);
  const [ringTaken, setRingTaken] = useState<{ top: boolean; bottom: boolean }>({
    top: false,
    bottom: false,
  });
  const heroCollageRef = useRef<HTMLDivElement | null>(null);
  const heroSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const section = heroSectionRef.current;
    const collage = heroCollageRef.current;
    if (!section || !collage) return;

    let rafId = 0;
    let tx = 0;
    let ty = 0;

    const apply = () => {
      rafId = 0;
      collage.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = section.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      tx = nx * 10;
      ty = ny * 7;
      if (!rafId) rafId = window.requestAnimationFrame(apply);
    };

    const onLeave = () => {
      tx = 0;
      ty = 0;
      if (!rafId) rafId = window.requestAnimationFrame(apply);
    };

    section.addEventListener('pointermove', onMove);
    section.addEventListener('pointerleave', onLeave);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const collectHeroRing = useCallback((slot: 'top' | 'bottom') => {
    playRetroSfx('ring', true, 0.52);
    setHeroRings((prev) => prev + 1);
    setRingTaken((prev) => ({ ...prev, [slot]: true }));
    window.setTimeout(() => {
      setRingTaken((prev) => ({ ...prev, [slot]: false }));
    }, 2800);
  }, []);

  const handleSpriteHop = useCallback((character: 'sonic' | 'shadow') => {
    playRetroSfx(character === 'shadow' ? 'spindash' : 'jump', true, 0.55);
    window.setTimeout(() => playRetroSfx('ring', true, 0.48), 95);
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#0B1220]">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/94 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-4 lg:gap-8">
          <a
            href="#top"
            onClick={handleNavTick}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0B1220] whitespace-nowrap shrink-0"
          >
            Sonic Soundbreak
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-4 lg:gap-7 text-[13px] lg:text-sm font-medium text-slate-600"
          >
            <a
              href="#story"
              onClick={handleNavTick}
              className="hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0"
            >
              Story
            </a>
            <a
              href="#characters"
              onClick={handleNavTick}
              className="hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0"
            >
              Characters
            </a>
            <a
              href="#highlights"
              onClick={handleNavTick}
              className="hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0"
            >
              Highlights
            </a>
            <a
              href="#minigames"
              onClick={handleNavTick}
              className="hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0"
            >
              Minigames
            </a>
            <a
              href="#download"
              onClick={handleNavTick}
              className="hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0"
            >
              Download
            </a>
            <a
              href="#suggestions"
              onClick={handleNavTick}
              className="hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0"
            >
              Suggestions
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#minigames"
              onClick={() => playRetroSfx('jump', true, 0.45)}
              className="px-3.5 sm:px-4 py-2 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052CC]"
            >
              <span>Play Minigames</span>
              <ArrowDown className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Compact Mobile Quick-Jump Bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="md:hidden border-t border-slate-100/90 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600"
        >
          <a href="#story" onClick={handleNavTick} className="py-1 whitespace-nowrap shrink-0 hover:text-[#0B1220]">
            Story
          </a>
          <a href="#characters" onClick={handleNavTick} className="py-1 whitespace-nowrap shrink-0 hover:text-[#0B1220]">
            Cast
          </a>
          <a href="#highlights" onClick={handleNavTick} className="py-1 whitespace-nowrap shrink-0 hover:text-[#0B1220]">
            Highlights
          </a>
          <a href="#minigames" onClick={handleNavTick} className="py-1 whitespace-nowrap shrink-0 hover:text-[#0B1220]">
            Games
          </a>
          <a href="#download" onClick={handleNavTick} className="py-1 whitespace-nowrap shrink-0 hover:text-[#0B1220]">
            Download
          </a>
          <a href="#suggestions" onClick={handleNavTick} className="py-1 whitespace-nowrap shrink-0 hover:text-[#0B1220]">
            Forum
          </a>
        </nav>
      </header>

      {/* Scroll Progress Hairline & Wide-Screen Chapter Rail */}
      <ScrollProgressRail onJump={handleNavTick} />

      <main id="top">
        {/* Elevated Full-Presence Sleek White Hero */}
        <section
          ref={heroSectionRef}
          className="relative overflow-hidden border-b border-slate-200/80 bg-white"
        >
          <img
            src={KEY_ART.heroBackdrop}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-65 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(96deg, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0.78) 45%, rgba(255,255,255,0.22) 100%)',
            }}
          />

          {/* Subtle cinematic speed streaks drifting across horizon */}
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="anim-speed-streak absolute top-[22%] left-0 w-44 h-[2px] bg-gradient-to-r from-transparent via-[#0052CC]/35 to-transparent" />
            <div
              className="anim-speed-streak absolute top-[64%] left-0 w-36 h-[2px] bg-gradient-to-r from-transparent via-[#DC2626]/28 to-transparent"
              style={{ animationDelay: '2.2s', animationDuration: '5.8s' }}
            />
          </div>

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 md:py-16 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            {/* Left Stack */}
            <div className="lg:col-span-6 flex flex-col items-start gap-5 sm:gap-6">
              <img
                src={PROCESSED_ASSETS.logo}
                alt="Sonic Soundbreak logo"
                referrerPolicy="no-referrer"
                className="w-full max-w-[280px] sm:max-w-[360px] lg:max-w-[405px] h-auto object-contain select-none"
              />

              <h1 className="font-display font-extrabold tracking-tight text-[#0B1220] text-[clamp(2.4rem,4.6vw,4rem)] leading-[1.02] text-balance">
                Something Has Taken the Death Egg.
              </h1>

              <p className="text-[16px] leading-relaxed text-slate-600 max-w-lg">
                An upcoming Sonic fangame showcase featuring Sonic and Shadow. Scroll to reveal each chapter, or jump straight into 14 playable minigames — follow{' '}
                <a
                  href="https://www.tiktok.com/@sage.aepz"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleNavTick}
                  className="font-semibold text-[#0052CC] hover:text-[#003E99] underline underline-offset-2"
                >
                  @sage.aepz
                </a>{' '}
                on Tiktok to support me!
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href="#minigames"
                  onClick={() => playRetroSfx('jump', true, 0.45)}
                  className="px-4 py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052CC]"
                >
                  <span>Play 14 Minigames</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </a>
                <a
                  href="#story"
                  onClick={handleNavTick}
                  className="px-4 py-2.5 rounded-full border border-slate-200 hover:border-slate-300 bg-white text-[#0B1220] text-[13px] font-medium inline-flex items-center transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0052CC]"
                >
                  Begin the Reveal
                </a>
                <a
                  href="#download"
                  onClick={handleNavTick}
                  className="px-4 py-2.5 rounded-full border border-slate-200 hover:border-slate-300 bg-white text-[#0B1220] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0052CC]"
                >
                  <Download className="w-3.5 h-3.5 text-[#0052CC]" />
                  <span>Download Game</span>
                </a>
              </div>

              {/* Compact Interactive Sprite Duo */}
              <div className="flex items-end gap-4 pt-3 px-4 py-2.5 rounded-2xl bg-white/90 border border-slate-200/80 shadow-xs">
                <CharacterSprite
                  character="sonic"
                  mode="run"
                  facing="right"
                  scale={0.98}
                  interactive
                  onHop={() => handleSpriteHop('sonic')}
                  label="Sonic running sprite"
                />
                <CharacterSprite
                  character="shadow"
                  mode="run"
                  facing="right"
                  scale={0.94}
                  interactive
                  onHop={() => handleSpriteHop('shadow')}
                  label="Shadow skating sprite"
                />
                <span className="text-xs text-slate-500 pb-1.5 pl-1 whitespace-nowrap">
                  {heroRings > 0 ? (
                    <span className="font-mono tabular-nums text-amber-600 font-semibold">
                      Rings ×{heroRings}
                    </span>
                  ) : (
                    'Tap sprites or rings'
                  )}
                </span>
              </div>
            </div>

            {/* Right Dual-Character Cutout Collage */}
            <div
              ref={heroCollageRef}
              className="lg:col-span-6 relative flex items-center justify-center min-h-[260px] sm:min-h-[380px] lg:min-h-[460px] transition-transform duration-150 ease-out"
            >
              <div
                aria-hidden="true"
                className="w-[245px] sm:w-[370px] lg:w-[440px] aspect-square rounded-full border border-slate-200/90 bg-white/85 absolute"
              />
              <div
                aria-hidden="true"
                className="w-[190px] sm:w-[290px] lg:w-[338px] aspect-square rounded-full border border-dashed border-[#0052CC]/30 absolute"
              />
              <div
                aria-hidden="true"
                className="absolute right-4 sm:right-8 top-1/4 w-32 sm:w-40 h-[3px] bg-gradient-to-l from-cyan-400/90 to-transparent rounded-full -rotate-12"
              />
              <div
                aria-hidden="true"
                className="absolute left-2 sm:left-6 bottom-1/4 w-28 sm:w-36 h-[3px] bg-gradient-to-r from-red-500/70 to-transparent rounded-full -rotate-12"
              />

              {/* Interactive clickable golden ring accents */}
              {!ringTaken.top && (
                <button
                  type="button"
                  aria-label="Collect golden ring"
                  onClick={() => collectHeroRing('top')}
                  className="hidden sm:block absolute right-14 top-12 w-10 h-10 rounded-full border-[5px] border-amber-400 ring-2 ring-amber-200/70 anim-float-slow z-30 cursor-pointer hover:scale-110 transition-transform"
                />
              )}
              {!ringTaken.bottom && (
                <button
                  type="button"
                  aria-label="Collect golden ring"
                  onClick={() => collectHeroRing('bottom')}
                  className="hidden sm:block absolute left-14 bottom-16 w-7 h-7 rounded-full border-[4px] border-amber-400/90 anim-float-slow z-30 cursor-pointer hover:scale-115 transition-transform"
                  style={{ animationDelay: '1.8s' }}
                />
              )}

              <img
                src={PROCESSED_ASSETS.sonicLeap}
                alt="Sonic the Hedgehog leaping forward"
                referrerPolicy="no-referrer"
                className="relative z-10 h-[250px] sm:h-[360px] lg:h-[435px] w-auto object-contain select-none -translate-x-3 sm:-translate-x-6 lg:-translate-x-8 anim-float-slow"
                style={{ filter: 'drop-shadow(0 24px 36px rgba(11, 18, 32, 0.18))' }}
              />

              <div className="absolute right-0 sm:right-4 bottom-4 sm:bottom-8 lg:bottom-10 z-20 w-[104px] sm:w-[140px] lg:w-[162px] aspect-square rounded-3xl bg-[#0B1220] border-2 border-white shadow-xl flex items-center justify-center overflow-hidden p-2">
                <img
                  src={PROCESSED_ASSETS.shadowPortrait}
                  alt="Shadow the Hedgehog"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain pixel-art select-none"
                />
              </div>

              <div className="hidden sm:flex absolute left-6 top-6 z-20 w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-sm items-center justify-center p-2.5">
                <img
                  src={PROCESSED_ASSETS.emblem}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </div>

          {/* Lively Dual-Lane Sonic & Shadow Sprite Runner Strip */}
          <div className="relative z-10 border-t border-slate-200/80 bg-white/90 h-14 overflow-hidden">
            <div className="max-w-6xl mx-auto px-6 md:px-10 h-full flex items-center justify-between text-xs text-slate-500 relative">
              <div className="hidden sm:flex items-center gap-3 z-20 bg-white/90 pr-4">
                <img
                  src={PROCESSED_ASSETS.emblem}
                  alt=""
                  aria-hidden="true"
                  className="w-5 h-5 object-contain"
                />
                <span className="font-medium text-[#0B1220]">Sonic Soundbreak</span>
              </div>

              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="anim-dash-ltr-fast absolute bottom-1 left-0 flex items-end gap-6">
                  <CharacterSprite
                    character="sonic"
                    mode="run"
                    facing="right"
                    scale={0.92}
                    label="Sonic racing"
                  />
                  <CharacterSprite
                    character="shadow"
                    mode="run"
                    facing="right"
                    scale={0.88}
                    label="Shadow racing"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 ml-auto z-20 bg-white/90 pl-4">
                {NARRATIVE_BEATS.map((b) => (
                  <a
                    key={b.id}
                    href={`#${b.id}`}
                    onClick={handleNavTick}
                    className="font-mono tabular-nums hover:text-[#0052CC] transition-colors"
                  >
                    {b.indexLabel}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Scroll-Triggered Fade-In & Fade-Out Chapters */}
        <div id="story" className="scroll-mt-16 max-w-6xl mx-auto px-6 md:px-10 py-8 md:py-12 space-y-2">
          {NARRATIVE_BEATS.map((beat) => (
            <ScrollRevealBeat
              key={beat.id}
              beat={beat}
              onEnterView={handleBeatEnter}
              onSpriteHop={handleSpriteHop}
            />
          ))}
        </div>

        {/* Interactive Dual Sonic & Shadow Roster + Highlights */}
        <CharactersSection onSpriteHop={handleSpriteHop} />

        {/* Phase 3: 14 Playable Sonic & Shadow Promo Minigames */}
        <MinigameArcade />

        {/* Upcoming Trailer, 4 Standard Image Spots & Static Game Download */}
        <MediaDownloadSection />

        {/* Player Suggestions Community Forum */}
        <PlayerSuggestionsSection />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <img
              src={PROCESSED_ASSETS.emblem}
              alt=""
              aria-hidden="true"
              className="w-6 h-6 object-contain"
            />
            <span className="font-display font-semibold text-sm text-[#0B1220]">
              Sonic Soundbreak
            </span>
          </div>
          <nav className="flex flex-wrap justify-center items-center gap-4 sm:gap-6" aria-label="Footer navigation">
            <a href="#story" onClick={handleNavTick} className="hover:text-[#0B1220] transition-colors">
              Story
            </a>
            <a href="#characters" onClick={handleNavTick} className="hover:text-[#0B1220] transition-colors">
              Characters
            </a>
            <a href="#highlights" onClick={handleNavTick} className="hover:text-[#0B1220] transition-colors">
              Highlights
            </a>
            <a href="#minigames" onClick={handleNavTick} className="hover:text-[#0B1220] transition-colors">
              Minigames
            </a>
            <a href="#download" onClick={handleNavTick} className="hover:text-[#0B1220] transition-colors">
              Download
            </a>
            <a href="#suggestions" onClick={handleNavTick} className="hover:text-[#0B1220] transition-colors">
              Suggestions
            </a>
          </nav>
          <p className="text-center sm:text-right">Fan-made promo · No plot spoilers</p>
        </div>
      </footer>
    </div>
  );
}
