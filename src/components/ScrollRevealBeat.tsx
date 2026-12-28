import { useEffect, useRef } from 'react';
import { computeScrollOpacity, computeScrollTranslateY } from '../utils/playlistLogic';
import { KEY_ART, PROCESSED_ASSETS, type NarrativeBeat } from '../data/soundbreak';
import { CharacterSprite } from './CharacterSprite';

interface ScrollRevealBeatProps {
  beat: NarrativeBeat;
  onEnterView?: (beatId: string) => void;
  onSpriteHop?: (character: 'sonic' | 'shadow') => void;
}

/**
 * Rich scroll-linked fade-in AND fade-out narrative bands.
 * Updates DOM opacity & translate3d directly inside requestAnimationFrame
 * so mobile & tablet scroll momentum stays 60fps without React re-renders.
 */
export function ScrollRevealBeat({ beat, onEnterView, onSpriteHop }: ScrollRevealBeatProps) {
  const ref = useRef<HTMLElement | null>(null);
  const emblemRef = useRef<HTMLImageElement | null>(null);
  const wasCenteredRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      el.style.opacity = '1';
      el.style.transform = 'translate3d(0, 0, 0)';
      el.setAttribute('data-visible', 'true');
      el.setAttribute('data-opacity', '1.00');
      return;
    }

    let rafId = 0;

    const update = () => {
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const centerY = rect.top + rect.height / 2;

      const nextOpacity = computeScrollOpacity(centerY, vh, 0.14);
      const nextY = computeScrollTranslateY(centerY, vh);
      const isNowVisible = nextOpacity >= 0.5;

      node.style.opacity = nextOpacity.toFixed(3);
      node.style.transform = `translate3d(0, ${nextY.toFixed(1)}px, 0)`;
      node.setAttribute('data-visible', isNowVisible ? 'true' : 'false');
      node.setAttribute('data-opacity', nextOpacity.toFixed(2));

      if (emblemRef.current) {
        emblemRef.current.style.transform = `rotate(${(nextY * 0.45).toFixed(1)}deg)`;
      }

      if (isNowVisible && !wasCenteredRef.current) {
        wasCenteredRef.current = true;
        onEnterView?.(beat.id);
      } else if (!isNowVisible && wasCenteredRef.current && nextOpacity < 0.25) {
        wasCenteredRef.current = false;
      }
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        update();
      });
    };

    update();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [beat.id, onEnterView]);

  const styleObj = {
    opacity: 1,
    transform: 'translate3d(0, 0, 0)',
    transition: 'opacity 140ms linear, transform 160ms linear',
    willChange: 'opacity, transform' as const,
  };

  // Beat 01: Background-removed Sonic Sky cutout soaring over sleek geometric cobalt graphic
  if (beat.visualType === 'sky') {
    return (
      <section
        ref={ref}
        id={beat.id}
        data-visible="true"
        data-opacity="1.00"
        className="scroll-mt-24 md:scroll-mt-16 py-6 md:py-12"
        style={styleObj}
      >
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/80 px-5 py-8 sm:px-7 sm:py-10 md:px-12 md:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <img
            src={KEY_ART.chapterCobalt}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(95deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 48%, rgba(255,255,255,0.28) 100%)',
            }}
          />

          <div className="relative z-10 lg:col-span-6 space-y-5">
            <span className="font-mono text-xs tracking-wider text-[#0052CC] tabular-nums block">
              Chapter {beat.indexLabel}
            </span>
            <h2 className="font-display font-bold tracking-tight text-[#0B1220] text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.06] text-balance">
              {beat.headline}
            </h2>
            <div className="flex items-center gap-3 pt-2">
              <div className="h-[2px] w-16 bg-[#0052CC]" aria-hidden="true" />
              <div className="h-[2px] w-6 bg-amber-500" aria-hidden="true" />
            </div>
            <div className="pt-2 flex items-center gap-4">
              <CharacterSprite
                character="sonic"
                mode="run"
                facing="right"
                scale={1}
                interactive
                onHop={() => onSpriteHop?.('sonic')}
                label="Sonic sprite"
              />
              <CharacterSprite
                character="shadow"
                mode="idle"
                facing="left"
                scale={0.96}
                interactive
                onHop={() => onSpriteHop?.('shadow')}
                label="Shadow sprite"
              />
            </div>
          </div>

          <div className="relative z-10 lg:col-span-6 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute w-[250px] sm:w-[330px] aspect-square rounded-full border border-dashed border-[#0052CC]/30 bg-white/75"
            />
            <div
              aria-hidden="true"
              className="absolute right-2 top-8 w-28 h-[3px] bg-gradient-to-l from-cyan-400 to-transparent rounded-full -rotate-12"
            />
            <img
              src={PROCESSED_ASSETS.sonicSky}
              alt="Sonic leaping dynamically"
              referrerPolicy="no-referrer"
              className="relative z-10 w-full max-w-[420px] h-auto object-contain select-none"
              style={{ filter: 'drop-shadow(0 18px 28px rgba(0, 82, 204, 0.18))' }}
            />
          </div>
        </div>
      </section>
    );
  }

  // Beat 02: Transparent Sonic Stance cutout + Sonic/Shadow interactive sprites
  if (beat.visualType === 'stance') {
    return (
      <section
        ref={ref}
        id={beat.id}
        data-visible="true"
        data-opacity="1.00"
        className="scroll-mt-24 md:scroll-mt-16 py-6 md:py-12"
        style={styleObj}
      >
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-5 py-8 sm:px-7 sm:py-10 md:px-12 md:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <img
            src={KEY_ART.chapterCobalt}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-28 pointer-events-none select-none -scale-x-100"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(265deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 55%, rgba(255,255,255,0.45) 100%)',
            }}
          />
          <div className="relative z-10 lg:col-span-5 order-2 lg:order-1 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="w-[240px] sm:w-[300px] aspect-square rounded-full bg-slate-50 border border-slate-200/90 absolute"
            />
            <div
              aria-hidden="true"
              className="w-[290px] sm:w-[355px] aspect-square rounded-full border border-slate-200/60 absolute"
            />
            <img
              src={PROCESSED_ASSETS.sonicStance}
              alt="Sonic standing ready"
              referrerPolicy="no-referrer"
              className="relative z-10 h-[280px] sm:h-[340px] w-auto object-contain select-none"
              style={{ filter: 'drop-shadow(0 18px 28px rgba(11, 18, 32, 0.14))' }}
            />
          </div>

          <div className="relative z-10 lg:col-span-7 order-1 lg:order-2 flex flex-col lg:items-end lg:text-right gap-5">
            <span className="font-mono text-xs tracking-wider text-[#0052CC] tabular-nums">
              Chapter {beat.indexLabel}
            </span>
            <h2 className="font-display font-bold tracking-tight text-[#0B1220] text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.06] text-balance max-w-xl">
              {beat.headline}
            </h2>
            <div className="flex items-center gap-3 pt-1" aria-hidden="true">
              <div className="h-[2px] w-6 bg-cyan-400" />
              <div className="h-[2px] w-16 bg-[#0052CC]" />
            </div>
            <div className="flex items-center gap-4 pt-2">
              <CharacterSprite
                character="sonic"
                mode="idle"
                facing="right"
                scale={1.1}
                interactive
                onHop={() => onSpriteHop?.('sonic')}
                label="Sonic idle sprite"
              />
              <CharacterSprite
                character="sonic"
                mode="spin"
                facing="right"
                scale={1.05}
                interactive
                onHop={() => onSpriteHop?.('sonic')}
                label="Sonic spin sprite"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Beat 03: High-contrast Shadow Obsidian Panel with huge crisp Battle Portrait + Rocket-Skate Run!
  if (beat.visualType === 'shadow-tone') {
    return (
      <section
        ref={ref}
        id={beat.id}
        data-visible="true"
        data-opacity="1.00"
        className="scroll-mt-24 md:scroll-mt-16 py-6 md:py-12"
        style={styleObj}
      >
        <div className="relative overflow-hidden rounded-3xl bg-[#0B1220] text-white px-5 py-8 sm:px-7 sm:py-10 md:px-14 md:py-14">
          <img
            src={KEY_ART.chapterShadow}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(92deg, rgba(11,18,32,0.92) 0%, rgba(11,18,32,0.72) 50%, rgba(11,18,32,0.34) 100%)',
            }}
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <span className="font-mono text-xs tracking-wider text-red-400 tabular-nums block">
                Chapter {beat.indexLabel}
              </span>
              <h2 className="font-display font-bold tracking-tight text-white text-[clamp(2rem,3.8vw,3.3rem)] leading-[1.06] text-balance">
                {beat.headline}
              </h2>
              <div className="flex items-center gap-2 pt-2" aria-hidden="true">
                <div className="h-[2px] w-16 bg-red-500" />
                <div className="h-[2px] w-8 bg-white/35" />
              </div>
              <div className="pt-3 flex items-center gap-5">
                <CharacterSprite
                  character="shadow"
                  mode="run"
                  facing="right"
                  scale={1.15}
                  interactive
                  onHop={() => onSpriteHop?.('shadow')}
                  label="Shadow skating sprite"
                />
                <CharacterSprite
                  character="shadow"
                  mode="dash"
                  facing="right"
                  scale={1.08}
                  interactive
                  onHop={() => onSpriteHop?.('shadow')}
                  label="Shadow dash sprite"
                />
              </div>
            </div>

            <div className="lg:col-span-5 flex items-center justify-center">
              <div className="relative w-[220px] sm:w-[270px] aspect-square flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border border-red-500/35 bg-red-950/20"
                />
                <img
                  src={PROCESSED_ASSETS.shadowPortrait}
                  alt="Shadow the Hedgehog"
                  referrerPolicy="no-referrer"
                  className="relative z-10 w-[185px] sm:w-[225px] h-auto object-contain pixel-art select-none"
                  style={{ filter: 'drop-shadow(0 16px 28px rgba(0, 0, 0, 0.5))' }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Beat 04: Transparent Cobalt Emblem centerpiece flanked by Sonic & Shadow face-off sprites
  if (beat.visualType === 'emblem') {
    return (
      <section
        ref={ref}
        id={beat.id}
        data-visible="true"
        data-opacity="1.00"
        className="scroll-mt-24 md:scroll-mt-16 py-6 md:py-12"
        style={styleObj}
      >
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/75 px-5 py-8 sm:px-7 sm:py-10 md:px-12 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <img
            src={KEY_ART.arcadeBanner}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-28 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(270deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 56%, rgba(255,255,255,0.45) 100%)',
            }}
          />
          <div className="relative z-10 lg:col-span-5 flex items-center justify-center">
            <div className="relative w-[220px] sm:w-[270px] aspect-square flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full border border-dashed border-slate-300"
              />
              <div
                aria-hidden="true"
                className="absolute inset-5 rounded-full bg-white border border-slate-200/80 shadow-xs"
              />
              <img
                ref={emblemRef}
                src={PROCESSED_ASSETS.emblem}
                alt="Sonic cobalt emblem"
                referrerPolicy="no-referrer"
                className="relative z-10 w-[142px] sm:w-[172px] h-auto object-contain select-none transition-transform duration-500"
              />
            </div>
          </div>

          <div className="relative z-10 lg:col-span-7 flex flex-col lg:items-end lg:text-right gap-5">
            <span className="font-mono text-xs tracking-wider text-[#0052CC] tabular-nums">
              Chapter {beat.indexLabel}
            </span>
            <h2 className="font-display font-bold tracking-tight text-[#0B1220] text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.06] text-balance max-w-2xl">
              {beat.headline}
            </h2>
            <div className="flex items-center gap-3 pt-1" aria-hidden="true">
              <div className="h-[2px] w-6 bg-red-500" />
              <div className="h-[2px] w-16 bg-[#0052CC]" />
            </div>
            {/* Rival sprite face-off */}
            <div className="flex items-end gap-5 pt-2">
              <CharacterSprite
                character="sonic"
                mode="idle"
                facing="right"
                scale={1.08}
                interactive
                onHop={() => onSpriteHop?.('sonic')}
                label="Sonic facing rival"
              />
              <span className="font-mono text-xs text-slate-400 pb-2">×</span>
              <CharacterSprite
                character="shadow"
                mode="idle"
                facing="left"
                scale={1.06}
                interactive
                onHop={() => onSpriteHop?.('shadow')}
                label="Shadow facing rival"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Beat 05: Grand Finale — Transparent Sonic Soundbreak logo flanked by Sonic & Shadow + dual sprite race!
  return (
    <section
      ref={ref}
      id={beat.id}
      data-visible="true"
      data-opacity="1.00"
      className="scroll-mt-24 md:scroll-mt-16 py-8 md:py-16"
      style={styleObj}
    >
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-5 py-10 sm:px-6 sm:py-14 md:px-14 md:py-20">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-65"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 55%, rgba(0, 82, 204, 0.08) 0%, transparent 40%), radial-gradient(circle at 82% 55%, rgba(220, 38, 38, 0.08) 0%, transparent 40%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Sonic Cutout */}
          <div className="hidden lg:flex lg:col-span-3 justify-center">
            <img
              src={PROCESSED_ASSETS.sonicLeap}
              alt="Sonic the Hedgehog"
              referrerPolicy="no-referrer"
              className="h-[250px] w-auto object-contain select-none"
              style={{ filter: 'drop-shadow(0 16px 24px rgba(0, 82, 204, 0.16))' }}
            />
          </div>

          {/* Center Logo + Headline */}
          <div className="lg:col-span-6 flex flex-col items-center text-center gap-6">
            <span className="font-mono text-xs tracking-wider text-[#0052CC] tabular-nums">
              Chapter {beat.indexLabel}
            </span>

            <img
              src={PROCESSED_ASSETS.logo}
              alt="Sonic Soundbreak transparent logo"
              referrerPolicy="no-referrer"
              className="w-full max-w-[390px] h-auto object-contain select-none"
            />

            <h2 className="font-display font-extrabold tracking-tight text-[#0B1220] text-[clamp(2.2rem,4.4vw,3.75rem)] leading-[1.04] text-balance">
              {beat.headline}
            </h2>
          </div>

          {/* Right Shadow Portrait */}
          <div className="hidden lg:flex lg:col-span-3 justify-center">
            <img
              src={PROCESSED_ASSETS.shadowPortrait}
              alt="Shadow the Hedgehog"
              referrerPolicy="no-referrer"
              className="w-[195px] h-auto object-contain pixel-art select-none"
              style={{ filter: 'drop-shadow(0 16px 24px rgba(220, 38, 38, 0.18))' }}
            />
          </div>
        </div>

        {/* Live dual Sonic & Shadow 16-bit sprint horizon */}
        <div className="relative z-10 w-full h-14 mt-10 border-b border-slate-200 overflow-hidden">
          <div className="anim-dash-ltr absolute bottom-0 left-0">
            <CharacterSprite
              character="sonic"
              mode="run"
              facing="right"
              scale={1.08}
              label="Sonic dashing across the horizon"
            />
          </div>
          <div
            className="anim-dash-rtl absolute bottom-0 left-0"
            style={{ animationDelay: '0.8s' }}
          >
            <CharacterSprite
              character="shadow"
              mode="run"
              facing="left"
              scale={1.02}
              label="Shadow dashing across the horizon"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
