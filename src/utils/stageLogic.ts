/**
 * Pure math helpers for the interactive 16-bit Sprite Stage,
 * scroll progress calculation, and Promo Card canvas layout.
 */

export function clampScrollProgress(scrollY: number, scrollHeight: number, viewportHeight: number): number {
  const maxScroll = Math.max(0, scrollHeight - viewportHeight);
  if (maxScroll <= 0 || !Number.isFinite(scrollY)) return 0;
  return Math.max(0, Math.min(1, scrollY / maxScroll));
}

export function getAnimationDurationSeconds(baseSeconds: number, speedMultiplier: number): number {
  if (!Number.isFinite(baseSeconds) || baseSeconds <= 0) return 0.6;
  const safeSpeed = Number.isFinite(speedMultiplier) ? Math.max(0.25, Math.min(3, speedMultiplier)) : 1;
  return Number((baseSeconds / safeSpeed).toFixed(3));
}

export function computeContainFit(
  srcWidth: number,
  srcHeight: number,
  boxWidth: number,
  boxHeight: number
): { width: number; height: number; x: number; y: number } {
  if (srcWidth <= 0 || srcHeight <= 0 || boxWidth <= 0 || boxHeight <= 0) {
    return { width: 0, height: 0, x: 0, y: 0 };
  }
  const srcRatio = srcWidth / srcHeight;
  const boxRatio = boxWidth / boxHeight;
  let width: number;
  let height: number;

  if (srcRatio > boxRatio) {
    width = boxWidth;
    height = boxWidth / srcRatio;
  } else {
    height = boxHeight;
    width = boxHeight * srcRatio;
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
    x: Math.round((boxWidth - width) / 2),
    y: Math.round((boxHeight - height) / 2),
  };
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'sonic-soundbreak-card';
}
