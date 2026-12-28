/**
 * Pure playlist, formatting, and scroll-reveal opacity calculations.
 * Kept strictly DOM-free for fast unit testing with node:test.
 */

export function getNextTrackIndex(currentIndex: number, totalTracks: number): number {
  if (totalTracks <= 0) return 0;
  const normalized = ((Math.trunc(currentIndex) % totalTracks) + totalTracks) % totalTracks;
  return (normalized + 1) % totalTracks;
}

export function getPrevTrackIndex(currentIndex: number, totalTracks: number): number {
  if (totalTracks <= 0) return 0;
  const normalized = ((Math.trunc(currentIndex) % totalTracks) + totalTracks) % totalTracks;
  return (normalized - 1 + totalTracks) % totalTracks;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSeconds = Math.floor(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.75;
  return Math.max(0, Math.min(1, volume));
}

export function clampProgress(currentTime: number, duration: number): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, currentTime / duration));
}

/**
 * Computes smooth scroll-triggered fade-in AND fade-out opacity (0..1)
 * based on an element's vertical center relative to the viewport height.
 *
 * - Inside the central comfort band (22%..78% of viewport), opacity is 1.
 * - Entering from bottom or exiting toward top smoothly fades to 0.08–1.
 */
export function computeScrollOpacity(
  elementCenterY: number,
  viewportHeight: number,
  minOpacity = 0.08
): number {
  if (!Number.isFinite(elementCenterY) || !Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return 1;
  }
  const ratio = elementCenterY / viewportHeight;
  const lowOuter = -0.1;
  const lowInner = 0.24;
  const highInner = 0.76;
  const highOuter = 1.1;

  if (ratio >= lowInner && ratio <= highInner) {
    return 1;
  }

  let t = 0;
  if (ratio < lowInner) {
    t = (ratio - lowOuter) / (lowInner - lowOuter);
  } else {
    t = (highOuter - ratio) / (highOuter - highInner);
  }

  const clamped = Math.max(0, Math.min(1, t));
  // Smoothstep easing for natural visual settling
  const eased = clamped * clamped * (3 - 2 * clamped);
  return Number((minOpacity + (1 - minOpacity) * eased).toFixed(3));
}

export function computeScrollTranslateY(elementCenterY: number, viewportHeight: number): number {
  if (!Number.isFinite(elementCenterY) || !Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return 0;
  }
  const delta = (elementCenterY / viewportHeight - 0.5) * 44;
  return Number(Math.max(-28, Math.min(28, delta)).toFixed(2));
}
