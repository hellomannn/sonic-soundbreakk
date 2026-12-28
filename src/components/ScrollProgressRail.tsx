import { useEffect, useState } from 'react';
import { clampScrollProgress } from '../utils/stageLogic';

interface NavTarget {
  id: string;
  label: string;
}

const RAIL_TARGETS: NavTarget[] = [
  { id: 'top', label: 'Top' },
  { id: 'beat-1', label: '01' },
  { id: 'beat-2', label: '02' },
  { id: 'beat-3', label: '03' },
  { id: 'beat-4', label: '04' },
  { id: 'beat-5', label: '05' },
  { id: 'characters', label: 'Cast' },
  { id: 'highlights', label: 'Highlights' },
  { id: 'minigames', label: 'Games' },
  { id: 'download', label: 'Download' },
  { id: 'suggestions', label: 'Forum' },
];

interface ScrollProgressRailProps {
  onJump: () => void;
}

/**
 * Razor-thin scroll progress bar anchored below the top header plus a
 * quiet floating right-edge chapter jump rail on wide screens.
 */
export function ScrollProgressRail({ onJump }: ScrollProgressRailProps) {
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState('top');

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      const sy = window.scrollY || 0;
      const sh = document.documentElement.scrollHeight;
      const vh = window.innerHeight || 900;
      setProgress(clampScrollProgress(sy, sh, vh));

      let current = 'top';
      const probeY = vh * 0.42;
      for (const target of RAIL_TARGETS) {
        const el = document.getElementById(target.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY) {
          current = target.id;
        }
      }
      setActiveId(current);
    };

    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        update();
      });
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <>
      {/* Top hairline progress meter */}
      <div
        aria-hidden="true"
        className="fixed top-[89px] md:top-16 inset-x-0 z-30 h-[2px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full transition-[width] duration-100 ease-linear"
          style={{
            width: `${(progress * 100).toFixed(2)}%`,
            background: 'linear-gradient(to right, #0052CC 0%, #0EA5E9 55%, #DC2626 100%)',
          }}
        />
      </div>

      {/* Subtle right-edge chapter rail (wide desktops only) */}
      <nav
        aria-label="Section quick jump"
        className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-20 flex-col items-end gap-1.5"
      >
        {RAIL_TARGETS.map((t) => {
          const isActive = activeId === t.id;
          return (
            <a
              key={t.id}
              href={`#${t.id}`}
              onClick={onJump}
              aria-current={isActive ? 'true' : undefined}
              className={`group flex items-center gap-2 py-0.5 text-[11px] font-mono tabular-nums transition-colors ${
                isActive ? 'text-[#0052CC] font-medium' : 'text-slate-500 hover:text-[#0B1220]'
              }`}
            >
              <span>{t.label}</span>
              <span
                aria-hidden="true"
                className={`h-[2px] rounded-full transition-all duration-150 ${
                  isActive
                    ? 'w-5 bg-[#0052CC]'
                    : 'w-2 bg-slate-300 group-hover:w-3.5 group-hover:bg-slate-500'
                }`}
              />
            </a>
          );
        })}
        <span
          aria-hidden="true"
          className="mt-2 pt-2 border-t border-slate-300/80 font-mono tabular-nums text-[10px] text-slate-500"
        >
          {Math.round(progress * 100)}%
        </span>
      </nav>
    </>
  );
}
