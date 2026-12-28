const warnedUrls = new Set<string>();

export function isLovableAssetUrl(url: string): boolean {
  if (!url) return false;
  return (
    url.includes('/__l5e/assets-v1/') ||
    /(?:^|\/\/)(?:[a-z0-9-]+\.)*lovable\.(?:dev|app)\b/i.test(url)
  );
}

export function formatAssetFailureWarning(
  url: string,
  context: 'image' | 'audio' | 'media',
  detail?: string,
): string {
  const originHint = url.startsWith('/__l5e/assets-v1/')
    ? ' (relative Lovable asset path — no https:// host was present in the .asset.json manifest)'
    : isLovableAssetUrl(url)
      ? ' (possible CORS or 403 restriction on Lovable asset URL)'
      : '';
  const extra = detail ? ` [${detail}]` : '';
  return `[Sonic Soundbreak] Failed to load ${context} asset${extra}: ${url}${originHint}`;
}

export function warnAssetLoadFailure(
  url: string | null | undefined,
  context: 'image' | 'audio' | 'media' = 'media',
  detail?: string,
): boolean {
  const normalized = url?.trim();
  if (!normalized || warnedUrls.has(normalized)) return false;
  if (!isLovableAssetUrl(normalized)) return false;
  warnedUrls.add(normalized);
  console.warn(formatAssetFailureWarning(normalized, context, detail));
  return true;
}

export function resetAssetWarningCache(): void {
  warnedUrls.clear();
}

let installed = false;

/**
 * Installs a single capture-phase error listener so any DOM image/audio/video
 * referencing a Lovable asset URL prints a clear console.warn with the exact URL
 * if it fails to load (including CORS, 403, or 404 failures).
 */
export function installAssetLoadWarningListener(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener(
    'error',
    (event) => {
      const target = event.target;
      if (target instanceof HTMLImageElement) {
        const rawSrc = target.getAttribute('src') || target.currentSrc || target.src;
        if (rawSrc && isLovableAssetUrl(rawSrc)) {
          warnAssetLoadFailure(rawSrc, 'image', 'load/CORS/403/404 error');
        }
      } else if (target instanceof HTMLAudioElement) {
        const rawSrc = target.getAttribute('src') || target.currentSrc || target.src;
        if (rawSrc && isLovableAssetUrl(rawSrc)) {
          warnAssetLoadFailure(rawSrc, 'audio', 'load/CORS/403/404 error');
        }
      } else if (target instanceof HTMLVideoElement) {
        const rawSrc = target.getAttribute('src') || target.currentSrc || target.src;
        if (rawSrc && isLovableAssetUrl(rawSrc)) {
          warnAssetLoadFailure(rawSrc, 'media', 'load/CORS/403/404 error');
        }
      } else if (target instanceof HTMLSourceElement) {
        const rawSrc = target.getAttribute('src') || target.src;
        if (rawSrc && isLovableAssetUrl(rawSrc)) {
          warnAssetLoadFailure(rawSrc, 'media', 'load/CORS/403/404 error');
        }
      }
    },
    true,
  );
}
