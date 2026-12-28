import { useEffect, useRef } from 'react';
import { BACKGROUND_TRACK_URLS } from '../data/soundbreak';
import { getNextTrackIndex } from '../utils/playlistLogic';
import { warnAssetLoadFailure } from '../utils/assetLoadMonitor';

const TRACK_INDEX_KEY = 'soundbreak_bg_idx_v2';

function readStartTrackIndex(total: number): number {
  if (typeof window === 'undefined' || total <= 0) return 0;
  try {
    const raw = window.localStorage.getItem(TRACK_INDEX_KEY);
    if (raw === null) return 0;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return 0;
    return ((parsed % total) + total) % total;
  } catch {
    return 0;
  }
}

function saveNextTrackIndex(nextIdx: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRACK_INDEX_KEY, String(nextIdx));
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Purely hidden, headless 24/7 looping playback engine across all 5 uploaded MP3 tracks.
 * - Zero visible UI, zero controls, zero text mentions anywhere.
 * - Uses a strict transition lock so `ended` never double-skips tracks.
 * - Persists queue cursor in localStorage so returning visits continue cycling
 *   through tracks 1 -> 2 -> 3 -> 4 -> 5 -> 1 instead of always replaying track 1.
 * - Silently preloads the upcoming track for seamless handoff.
 */
export function useHiddenBackgroundLoop(): void {
  const indexRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const transitioningRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const total = BACKGROUND_TRACK_URLS.length;
    if (total === 0) return;

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = 0.72;
    audio.loop = false;
    audioRef.current = audio;

    const preloader = new Audio();
    preloader.preload = 'none';
    preloadRef.current = preloader;

    const handlePreloadError = () => {
      const failedUrl = preloader.getAttribute('data-url');
      if (failedUrl) {
        warnAssetLoadFailure(failedUrl, 'audio', 'preload/CORS/403/404 error');
      }
    };
    preloader.addEventListener('error', handlePreloadError);

    const warmNext = (currentIdx: number) => {
      const upcoming = getNextTrackIndex(currentIdx, total);
      const upcomingUrl = BACKGROUND_TRACK_URLS[upcoming]!;
      if (preloader.getAttribute('data-url') !== upcomingUrl) {
        preloader.setAttribute('data-url', upcomingUrl);
        preloader.preload = 'auto';
        preloader.src = upcomingUrl;
        preloader.load();
      }
    };

    const loadAndPlay = (idx: number, saveNextCursor = true) => {
      const normalized = ((idx % total) + total) % total;
      indexRef.current = normalized;
      if (saveNextCursor) {
        saveNextTrackIndex(getNextTrackIndex(normalized, total));
      }
      const url = BACKGROUND_TRACK_URLS[normalized]!;
      audio.src = url;
      audio.currentTime = 0;
      audio.load();

      transitioningRef.current = false;
      audio.play().catch(() => {
        // Browser will allow playback naturally on the next user gesture
      });
    };

    const advanceToNext = () => {
      if (transitioningRef.current) return;
      transitioningRef.current = true;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      const next = getNextTrackIndex(indexRef.current, total);
      window.setTimeout(() => {
        if (audioRef.current === audio) {
          loadAndPlay(next, true);
        }
      }, 40);
    };

    const handleEnded = () => {
      advanceToNext();
    };

    const handlePlaying = () => {
      warmNext(indexRef.current);
    };

    const handleError = () => {
      const failedUrl = BACKGROUND_TRACK_URLS[indexRef.current];
      if (failedUrl) {
        warnAssetLoadFailure(failedUrl, 'audio', 'load/CORS/403/404 error');
      }
      if (retryTimerRef.current !== null) return;
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        if (audioRef.current === audio) {
          advanceToNext();
        }
      }, 600);
    };

    const handleCanPlay = () => {
      transitioningRef.current = false;
    };

    const unlockPlayback = () => {
      if (transitioningRef.current) return;
      if (audio.paused && audio.src) {
        audio.play().catch(() => {});
      }
    };

    const handleVisibility = () => {
      if (!document.hidden && !transitioningRef.current && audio.paused && audio.src) {
        audio.play().catch(() => {});
      }
    };

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('error', handleError);
    audio.addEventListener('canplay', handleCanPlay);

    // Pick up cleanly at the next rotated index so every single one of the 5 tracks plays
    const startIdx = readStartTrackIndex(total);
    loadAndPlay(startIdx, true);

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'click',
      'keydown',
      'touchstart',
      'wheel',
      'scroll',
    ];
    for (const ev of events) {
      window.addEventListener(ev, unlockPlayback, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('canplay', handleCanPlay);
      preloader.removeEventListener('error', handlePreloadError);
      for (const ev of events) {
        window.removeEventListener(ev, unlockPlayback);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
      audio.pause();
      audio.src = '';
      preloader.src = '';
      audioRef.current = null;
      preloadRef.current = null;
    };
  }, []);
}
