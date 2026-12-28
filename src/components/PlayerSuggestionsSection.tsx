import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { supabase, type SuggestionRecord } from '../lib/supabase';
import { playRetroSfx } from '../audio/retroSfx';
import {
  COOLDOWN_MS,
  COOLDOWN_STORAGE_KEY,
  DISPLAY_NAME_MAX,
  MESSAGE_MAX,
  classifySupabaseError,
  containsUrl,
  findLatestClientPostTimestamp,
  formatCooldown,
  formatRelativeTime,
  getCooldownRemainingMs,
  getOrCreateClientId,
  validateSuggestionInput,
} from '../utils/suggestionsLogic';

function readStoredCooldown(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredCooldown(timestampMs: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COOLDOWN_STORAGE_KEY, String(timestampMs));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

/**
 * Community feedback board matching Sonic Soundbreak's arcade aesthetic.
 * Posts directly to the Supabase `suggestions` table (display_name, message, client_id)
 * with persistent client_id tracking, URL blocking, and a strict 1-hour anti-raid cooldown.
 */
export function PlayerSuggestionsSection() {
  const [clientId, setClientId] = useState<string>('');
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState('');

  const [suggestions, setSuggestions] = useState<SuggestionRecord[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorKind, setFormErrorKind] = useState<'validation' | 'policy' | 'cooldown' | 'network' | 'unknown' | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [lastPostedAt, setLastPostedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const hasLoadedOnceRef = useRef(false);

  // Initialize persistent client_id and stored cooldown timestamp on mount
  useEffect(() => {
    const id = getOrCreateClientId(typeof window !== 'undefined' ? window.localStorage : null);
    setClientId(id);
    const storedCooldown = readStoredCooldown();
    if (storedCooldown) {
      setLastPostedAt(storedCooldown);
    }
  }, []);

  // Tick every second while cooldown is active (and refresh relative timestamps softly)
  const cooldownRemainingMs = useMemo(
    () => getCooldownRemainingMs(lastPostedAt, nowMs, COOLDOWN_MS),
    [lastPostedAt, nowMs],
  );
  const isOnCooldown = cooldownRemainingMs > 0;

  useEffect(() => {
    const intervalMs = isOnCooldown ? 1000 : 30_000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isOnCooldown]);

  const fetchSuggestions = useCallback(
    async (activeClientId?: string) => {
      if (!hasLoadedOnceRef.current) {
        setLoadingFeed(true);
      } else {
        setLoadingFeed(true);
      }
      setFeedError(null);

      try {
        const primary = await supabase
          .from('suggestions')
          .select('id, display_name, message, client_id, created_at')
          .order('created_at', { ascending: false })
          .limit(50);

        let error = primary.error;
        let data: SuggestionRecord[] | null = primary.data as SuggestionRecord[] | null;

        // Fallback if schema omits created_at or id
        if (error && String(error.code ?? '') === '42703') {
          const fallback = await supabase
            .from('suggestions')
            .select('display_name, message, client_id')
            .limit(50);
          error = fallback.error;
          data = fallback.data as SuggestionRecord[] | null;
        }

        if (error) {
          const classified = classifySupabaseError(error);
          setFeedError(classified.message);
          setLoadingFeed(false);
          hasLoadedOnceRef.current = true;
          return;
        }

        const rows = Array.isArray(data) ? data : [];
        setSuggestions(rows);

        const targetClientId = activeClientId || clientId;
        if (targetClientId) {
          const serverLatest = findLatestClientPostTimestamp(rows, targetClientId);
          if (serverLatest) {
            setLastPostedAt((prev) => {
              const next = prev && prev > serverLatest ? prev : serverLatest;
              writeStoredCooldown(next);
              return next;
            });
          }
        }
      } catch (err) {
        const classified = classifySupabaseError(err);
        setFeedError(classified.message);
      } finally {
        setLoadingFeed(false);
        hasLoadedOnceRef.current = true;
      }
    },
    [clientId],
  );

  useEffect(() => {
    if (!clientId) return;
    void fetchSuggestions(clientId);
  }, [clientId, fetchSuggestions]);

  const nameHasUrl = useMemo(() => containsUrl(displayName), [displayName]);
  const messageHasUrl = useMemo(() => containsUrl(message), [message]);
  const hasLiveUrlWarning = nameHasUrl || messageHasUrl;

  const handleRefresh = useCallback(() => {
    playRetroSfx('select', true, 0.4);
    setNowMs(Date.now());
    void fetchSuggestions(clientId);
  }, [clientId, fetchSuggestions]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormSuccess(null);
    setFormError(null);
    setFormErrorKind(null);

    const currentNow = Date.now();
    setNowMs(currentNow);

    // Re-check local cooldown state to guard against bypassed UI state
    const activeCooldownTs = Math.max(lastPostedAt ?? 0, readStoredCooldown() ?? 0) || null;
    const remaining = getCooldownRemainingMs(activeCooldownTs, currentNow, COOLDOWN_MS);
    if (remaining > 0) {
      setLastPostedAt(activeCooldownTs);
      setFormErrorKind('cooldown');
      setFormError(
        `Anti-raid cooldown active. You can post again in ${formatCooldown(remaining)}.`,
      );
      playRetroSfx('select', true, 0.35);
      return;
    }

    const validation = validateSuggestionInput(displayName, message);
    if (!validation.ok) {
      setFormErrorKind('validation');
      setFormError(validation.error);
      playRetroSfx('select', true, 0.35);
      return;
    }

    const activeClientId =
      clientId || getOrCreateClientId(typeof window !== 'undefined' ? window.localStorage : null);
    if (!clientId) setClientId(activeClientId);

    setSubmitting(true);
    try {
      const { error } = await supabase.from('suggestions').insert([
        {
          display_name: validation.displayName,
          message: validation.message,
          client_id: activeClientId,
        },
      ]);

      if (error) {
        const classified = classifySupabaseError(error);
        setFormErrorKind(classified.kind);
        setFormError(classified.message);
        playRetroSfx('select', true, 0.35);
        return;
      }

      const postedAt = Date.now();
      writeStoredCooldown(postedAt);
      setLastPostedAt(postedAt);
      setNowMs(postedAt);

      const optimisticRow: SuggestionRecord = {
        id: `local-${postedAt}`,
        display_name: validation.displayName,
        message: validation.message,
        client_id: activeClientId,
        created_at: new Date(postedAt).toISOString(),
      };
      setSuggestions((prev) => [optimisticRow, ...prev]);

      setDisplayName('');
      setMessage('');
      setFormSuccess('Suggestion posted! Thanks for helping shape Sonic Soundbreak.');
      playRetroSfx('ring', true, 0.52);

      // Sync with server feed in the background
      void fetchSuggestions(activeClientId);
    } catch (err) {
      const classified = classifySupabaseError(err);
      setFormErrorKind(classified.kind);
      setFormError(classified.message);
      playRetroSfx('select', true, 0.35);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="suggestions"
      className="scroll-mt-24 md:scroll-mt-16 border-t border-slate-200/80 bg-white"
      data-testid="player-suggestions-section"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-12 md:py-20 space-y-8 md:space-y-10">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="font-mono text-xs text-[#0052CC]">Community Board</p>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl md:text-4xl tracking-tight text-[#0B1220] text-balance">
              Player Suggestions
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600">
              Share ideas for new minigames, stages, or features. No links allowed, and each player
              may submit once per hour to keep the board spam-free.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 font-mono tabular-nums shrink-0">
            <span>{suggestions.length} recent</span>
            <span aria-hidden="true">·</span>
            <span>1 hr cooldown</span>
          </div>
        </div>

        {/* Two-Column Arcade Board: Post Form + Scrollable Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Post Suggestion Form Card */}
          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            {/* Subtle Retro Cobalt-to-Crimson Accent Bar */}
            <div
              aria-hidden="true"
              className="h-1.5 w-full"
              style={{
                background:
                  'repeating-linear-gradient(90deg, #0052CC 0 14px, #0B1220 14px 28px, #DC2626 28px 42px, #0B1220 42px 56px)',
              }}
            />

            <form onSubmit={handleSubmit} noValidate className="p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display font-bold text-lg text-[#0B1220] flex items-center gap-2">
                  <MessageSquarePlus className="w-5 h-5 text-[#0052CC]" aria-hidden="true" />
                  <span>Post a Suggestion</span>
                </h3>
                {isOnCooldown && (
                  <span
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#DC2626] tabular-nums whitespace-nowrap shrink-0"
                    data-testid="cooldown-indicator"
                    aria-live="polite"
                  >
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{formatCooldown(cooldownRemainingMs)}</span>
                  </span>
                )}
              </div>

              {/* Cooldown Banner */}
              {isOnCooldown && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="cooldown-banner"
                  className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 flex items-start gap-3 text-sm text-amber-950"
                >
                  <Clock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-950">Cooldown active</p>
                    <p className="text-xs leading-relaxed text-amber-900">
                      To prevent spam raids, you can post another suggestion in{' '}
                      <span
                        className="font-mono font-semibold tabular-nums"
                        data-testid="cooldown-timer"
                      >
                        {formatCooldown(cooldownRemainingMs)}
                      </span>
                      .
                    </p>
                  </div>
                </div>
              )}

              {/* Display Name Field */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="suggestion-display-name"
                    className="text-xs font-semibold text-[#0B1220]"
                  >
                    Display Name
                  </label>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      displayName.length >= DISPLAY_NAME_MAX ? 'text-[#DC2626]' : 'text-slate-500'
                    }`}
                  >
                    {displayName.length}/{DISPLAY_NAME_MAX}
                  </span>
                </div>
                <input
                  id="suggestion-display-name"
                  name="display_name"
                  type="text"
                  maxLength={DISPLAY_NAME_MAX}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (formError) {
                      setFormError(null);
                      setFormErrorKind(null);
                    }
                  }}
                  placeholder="e.g. SpeedRunner91"
                  disabled={submitting}
                  autoComplete="nickname"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-[#0B1220] placeholder:text-slate-400 bg-slate-50/60 focus:bg-white transition-colors focus:outline-none focus:ring-2 ${
                    nameHasUrl
                      ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-slate-200 focus:border-[#0052CC] focus:ring-[#0052CC]/20'
                  }`}
                />
              </div>

              {/* Suggestion Message Field */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="suggestion-message"
                    className="text-xs font-semibold text-[#0B1220]"
                  >
                    Suggestion
                  </label>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      message.length >= MESSAGE_MAX ? 'text-[#DC2626]' : 'text-slate-500'
                    }`}
                  >
                    {message.length}/{MESSAGE_MAX}
                  </span>
                </div>
                <textarea
                  id="suggestion-message"
                  name="message"
                  rows={4}
                  maxLength={MESSAGE_MAX}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (formError) {
                      setFormError(null);
                      setFormErrorKind(null);
                    }
                  }}
                  placeholder="Tell us what you'd love to see in Sonic Soundbreak (no links)..."
                  disabled={submitting}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed text-[#0B1220] placeholder:text-slate-400 bg-slate-50/60 focus:bg-white transition-colors resize-none focus:outline-none focus:ring-2 ${
                    messageHasUrl
                      ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-slate-200 focus:border-[#0052CC] focus:ring-[#0052CC]/20'
                  }`}
                />
              </div>

              {/* Live URL Warning */}
              {hasLiveUrlWarning && !formError && (
                <p
                  role="alert"
                  className="text-xs text-[#DC2626] flex items-center gap-1.5 font-medium"
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Links and URLs are blocked on this board.</span>
                </p>
              )}

              {/* Form Error Alert */}
              {formError && (
                <div
                  role="alert"
                  data-testid="suggestion-form-error"
                  data-error-kind={formErrorKind ?? 'unknown'}
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 flex items-start gap-2.5 text-xs leading-relaxed text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Form Success Alert */}
              {formSuccess && (
                <div
                  role="status"
                  data-testid="suggestion-form-success"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 flex items-start gap-2.5 text-xs leading-relaxed text-emerald-900"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{formSuccess}</span>
                </div>
              )}

              {/* Submit Action */}
              <div className="pt-1 flex flex-col gap-2.5">
                <button
                  type="submit"
                  disabled={submitting || isOnCooldown || hasLiveUrlWarning}
                  data-testid="submit-suggestion-button"
                  className="w-full min-h-11 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#0052CC] hover:bg-[#003E99] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052CC] cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Posting...</span>
                    </>
                  ) : isOnCooldown ? (
                    <>
                      <Clock className="w-4 h-4" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        Wait {formatCooldown(cooldownRemainingMs)}
                      </span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Post Suggestion</span>
                    </>
                  )}
                </button>
                <p className="text-[11px] text-slate-500 text-center">
                  One suggestion per hour per browser · Links disabled
                </p>
              </div>
            </form>
          </div>

          {/* Scrollable Recent Suggestions Feed */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-slate-50/70 overflow-hidden flex flex-col">
            <div className="px-6 py-4 bg-white border-b border-slate-200/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display font-bold text-lg text-[#0B1220]">
                  Recent Suggestions
                </h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  ({suggestions.length})
                </span>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loadingFeed}
                aria-label="Refresh suggestions feed"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 hover:border-slate-300 bg-white text-xs font-medium text-[#0B1220] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052CC]"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#0052CC] ${loadingFeed ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>

            <div
              className="p-4 sm:p-5 max-h-[440px] overflow-y-auto space-y-3"
              data-testid="suggestions-feed"
              aria-live="polite"
            >
              {loadingFeed && suggestions.length === 0 ? (
                <div className="space-y-3" aria-label="Loading suggestions">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-white border border-slate-200/80 p-4 space-y-2.5 animate-pulse"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="h-3.5 w-28 rounded bg-slate-200" />
                        <div className="h-3 w-14 rounded bg-slate-100" />
                      </div>
                      <div className="h-3.5 w-full rounded bg-slate-100" />
                      <div className="h-3.5 w-3/4 rounded bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : feedError ? (
                <div
                  role="alert"
                  data-testid="suggestions-feed-error"
                  className="rounded-2xl bg-white border border-red-200 p-6 text-center space-y-3"
                >
                  <AlertCircle className="w-6 h-6 text-[#DC2626] mx-auto" aria-hidden="true" />
                  <div className="space-y-1 max-w-md mx-auto">
                    <p className="font-display font-bold text-sm text-[#0B1220]">
                      Unable to load suggestions
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">{feedError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Try Again</span>
                  </button>
                </div>
              ) : suggestions.length === 0 ? (
                <div
                  data-testid="suggestions-feed-empty"
                  className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center space-y-2"
                >
                  <MessageSquarePlus
                    className="w-6 h-6 text-[#0052CC] mx-auto"
                    aria-hidden="true"
                  />
                  <p className="font-display font-bold text-sm text-[#0B1220]">
                    No suggestions yet
                  </p>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    Be the first player to drop an idea for Sonic Soundbreak.
                  </p>
                </div>
              ) : (
                suggestions.map((item, idx) => {
                  const key = item.id ?? `${item.client_id ?? 'anon'}-${idx}`;
                  const isOwnPost = Boolean(clientId && item.client_id === clientId);
                  return (
                    <article
                      key={String(key)}
                      className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 space-y-2"
                      data-testid="suggestion-item"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-display font-bold text-sm text-[#0B1220] truncate">
                            {item.display_name}
                          </span>
                          {isOwnPost && (
                            <>
                              <span aria-hidden="true" className="text-slate-300 text-xs">
                                ·
                              </span>
                              <span className="text-[11px] font-medium text-[#0052CC] shrink-0">
                                You
                              </span>
                            </>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {formatRelativeTime(item.created_at, nowMs)}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-700 break-words whitespace-pre-wrap">
                        {item.message}
                      </p>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
