import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PROCESSED_ASSETS } from '../data/soundbreak';
import { CharacterSprite } from './CharacterSprite';

interface CharactersSectionProps {
  onSpriteHop: (character: 'sonic' | 'shadow') => void;
}

/**
 * Interactive dual-character showcase & editorial highlights section.
 * Features live sprite pose switchers directly on both Sonic (White)
 * and Shadow (Obsidian) panels with zero plot spoilers or audio mentions.
 */
export function CharactersSection({ onSpriteHop }: CharactersSectionProps) {
  const [sonicPose, setSonicPose] = useState<'idle' | 'run' | 'spin'>('run');
  const [shadowPose, setShadowPose] = useState<'idle' | 'run' | 'dash'>('run');

  return (
    <>
      <section id="characters" className="scroll-mt-24 md:scroll-mt-16 py-14 md:py-24 bg-slate-50/75 border-y border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="font-mono text-xs text-[#0052CC] mb-2">Lead Roster</p>
              <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-extrabold tracking-tight text-[#0B1220] leading-[1.06] text-balance">
                Two legends. Two paths.
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">
              Switch stances directly on either card or tap the sprite to launch a classic jump.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Sonic Card */}
            <article className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-7 md:p-9 flex flex-col justify-between gap-7 shadow-xs">
              <div
                aria-hidden="true"
                className="absolute -right-14 -top-14 w-64 h-64 rounded-full bg-blue-50/90 border border-blue-100 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute right-8 top-8 w-20 h-20 rounded-full border border-dashed border-[#0052CC]/25 pointer-events-none"
              />

              <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div className="space-y-3 max-w-xs">
                  <span className="font-mono text-xs text-[#0052CC]">01 · Blue Blur</span>
                  <h3 className="font-display text-4xl font-extrabold tracking-tight text-[#0B1220]">
                    Sonic
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    Trying to find out why the Death Egg has been taken.
                  </p>
                </div>
                <img
                  src={PROCESSED_ASSETS.sonicStance}
                  alt="Sonic standing confidently"
                  referrerPolicy="no-referrer"
                  className="h-[205px] sm:h-[225px] w-auto object-contain select-none self-center sm:self-end shrink-0 anim-float-slow"
                  style={{ filter: 'drop-shadow(0 16px 24px rgba(0, 82, 204, 0.18))' }}
                />
              </div>

              {/* Interactive Sprite Pedestal + Switcher */}
              <div className="relative z-10 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-end justify-center pb-2.5">
                    <CharacterSprite
                      character="sonic"
                      mode={sonicPose}
                      facing="right"
                      scale={1.18}
                      interactive
                      onHop={() => onSpriteHop('sonic')}
                      label={`Sonic ${sonicPose} sprite`}
                    />
                  </div>
                  <div className="flex items-center p-1 rounded-lg bg-slate-100" role="group" aria-label="Sonic sprite stance">
                    {(['idle', 'run', 'spin'] as const).map((pose) => (
                      <button
                        key={pose}
                        type="button"
                        onClick={() => {
                          setSonicPose(pose);
                          onSpriteHop('sonic');
                        }}
                        className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer transition-colors ${
                          sonicPose === pose
                            ? 'bg-white text-[#0052CC] shadow-xs'
                            : 'text-slate-600 hover:text-[#0B1220]'
                        }`}
                      >
                        {pose}
                      </button>
                    ))}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400">16-Bit</span>
              </div>
            </article>

            {/* Shadow Card */}
            <article className="relative overflow-hidden rounded-3xl bg-[#0B1220] text-white p-7 md:p-9 flex flex-col justify-between gap-7 shadow-xs">
              <div
                aria-hidden="true"
                className="absolute -right-14 -top-14 w-64 h-64 rounded-full bg-red-600/15 border border-red-500/25 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute right-8 top-8 w-20 h-20 rounded-full border border-dashed border-red-500/30 pointer-events-none"
              />

              <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div className="space-y-3 max-w-xs">
                  <span className="font-mono text-xs text-red-400">02 · Dark Rival</span>
                  <h3 className="font-display text-4xl font-extrabold tracking-tight text-white">
                    Shadow
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-300">
                    Battling his deepest darkness as everything unfolds.
                  </p>
                </div>
                <img
                  src={PROCESSED_ASSETS.shadowPortrait}
                  alt="Shadow portrait"
                  referrerPolicy="no-referrer"
                  className="w-[162px] sm:w-[184px] h-auto object-contain pixel-art select-none self-center sm:self-end shrink-0 anim-float-slow"
                  style={{ filter: 'drop-shadow(0 18px 26px rgba(220, 38, 38, 0.25))' }}
                />
              </div>

              {/* Interactive Sprite Pedestal + Switcher */}
              <div className="relative z-10 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-end justify-center pb-2.5">
                    <CharacterSprite
                      character="shadow"
                      mode={shadowPose}
                      facing="right"
                      scale={1.14}
                      interactive
                      onHop={() => onSpriteHop('shadow')}
                      label={`Shadow ${shadowPose} sprite`}
                    />
                  </div>
                  <div className="flex items-center p-1 rounded-lg bg-white/10" role="group" aria-label="Shadow sprite stance">
                    {([
                      { id: 'idle', label: 'Idle' },
                      { id: 'run', label: 'Skate' },
                      { id: 'dash', label: 'Dash' },
                    ] as const).map((pose) => (
                      <button
                        key={pose.id}
                        type="button"
                        onClick={() => {
                          setShadowPose(pose.id);
                          onSpriteHop('shadow');
                        }}
                        className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                          shadowPose === pose.id
                            ? 'bg-[#DC2626] text-white shadow-xs'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {pose.label}
                      </button>
                    ))}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400">16-Bit</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Crisp Showcase Direction Highlights */}
      <section id="highlights" className="scroll-mt-24 md:scroll-mt-16 py-14 md:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#0052CC] mb-2">Showcase Experience</p>
              <h2 className="font-display text-[clamp(1.9rem,3.4vw,2.75rem)] font-extrabold tracking-tight text-[#0B1220] leading-tight text-balance">
                Sharp motion. Pure nostalgia. Zero spoilers.
              </h2>
            </div>
            <a
              href="#minigames"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0052CC] hover:text-[#003E99] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Jump to Minigames</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-7 flex flex-col justify-between gap-6">
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-[#0052CC]">01</span>
                <h3 className="font-display font-bold text-xl text-[#0B1220]">5-Chapter Scroll Reveal</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Every official teaser line fades into sharp focus and recedes smoothly as you travel down the page.
                </p>
              </div>
              <div className="flex items-center gap-3 pt-4 border-t border-slate-200/70">
                <img
                  src={PROCESSED_ASSETS.emblem}
                  alt=""
                  aria-hidden="true"
                  className="w-7 h-7 object-contain"
                />
                <span className="font-mono text-[11px] text-slate-500">01 → 05 Storyline</span>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-7 flex flex-col justify-between gap-6">
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-[#DC2626]">02</span>
                <h3 className="font-display font-bold text-xl text-[#0B1220]">14 Playable Minigames</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Jump, blink, match pairs, race rivals, and dodge orbits straight in the browser.
                </p>
              </div>
              <div className="flex items-end justify-between pt-4 border-t border-slate-200/70">
                <div className="flex items-end gap-3">
                  <CharacterSprite
                    character="sonic"
                    mode="spin"
                    facing="right"
                    scale={0.86}
                    interactive
                    onHop={() => onSpriteHop('sonic')}
                    label="Sonic spin"
                  />
                  <CharacterSprite
                    character="shadow"
                    mode="dash"
                    facing="right"
                    scale={0.84}
                    interactive
                    onHop={() => onSpriteHop('shadow')}
                    label="Shadow dash"
                  />
                </div>
                <a
                  href="#minigames"
                  className="font-mono text-[11px] text-[#0052CC] hover:underline"
                >
                  Play now
                </a>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-7 flex flex-col justify-between gap-6">
              <div className="space-y-2.5">
                <span className="font-mono text-xs text-[#0B1220]">03</span>
                <h3 className="font-display font-bold text-xl text-[#0B1220]">Strictly Spoiler-Free</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Only the creator&apos;s exact teaser lines appear here, keeping every story twist completely protected.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-slate-200/70">
                <img
                  src={PROCESSED_ASSETS.logo}
                  alt=""
                  aria-hidden="true"
                  className="h-7 w-auto object-contain"
                />
                <span className="font-mono text-[11px] text-slate-500">Official Promo</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
