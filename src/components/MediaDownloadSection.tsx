import { Download, Film, Image as ImageIcon } from 'lucide-react';
import { PROCESSED_ASSETS, UPCOMING_RELEASE } from '../data/soundbreak';

/**
 * Bottom showcase & release section featuring:
 * - Our Sonic Soundbreak logo directly paired next to the permanent Download Game (1 GB) button
 * - 5 uniform 16:9 media spots (1 trailer video spot + 4 standard image spots), all the exact same size
 */
export function MediaDownloadSection() {
  const { downloadUrl, downloadLabel, mediaSlots } = UPCOMING_RELEASE;

  return (
    <section
      id="download"
      className="scroll-mt-24 md:scroll-mt-16 border-t border-slate-200/80 bg-slate-50/60"
      data-testid="media-download-section"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-12 md:py-20 space-y-8 md:space-y-10">
        {/* Logo + Permanent Download Button Header Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs">
          <div className="space-y-1.5 max-w-md">
            <p className="font-mono text-xs text-[#0052CC]">Official Release</p>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-[#0B1220] text-balance">
              Trailer, Screens &amp; Download
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Grab the latest Sonic Soundbreak package below, and check back as preview media goes
              live.
            </p>
          </div>

          {/* Sonic Soundbreak logo directly beside the permanent Download Game (1 GB) button */}
          <div className="flex flex-wrap items-center gap-5 sm:gap-6 shrink-0">
            <img
              src={PROCESSED_ASSETS.logo}
              alt="Sonic Soundbreak logo"
              referrerPolicy="no-referrer"
              className="h-12 sm:h-14 w-auto object-contain select-none"
            />

            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="static-download-link"
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-[#0052CC] hover:bg-[#003E99] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052CC]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{downloadLabel}</span>
            </a>
          </div>
        </div>

        {/* 5 Uniform Same-Size Media Spots: 1 Trailer Video + 4 Standard Images */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4"
          data-testid="media-spots-grid"
        >
          {mediaSlots.map((slot) => {
            const isVideo = slot.kind === 'video';
            return (
              <article
                key={slot.id}
                data-testid={slot.id}
                className="flex flex-col gap-2.5"
              >
                <div
                  className={`relative w-full aspect-video rounded-2xl border overflow-hidden flex items-center justify-center ${
                    isVideo
                      ? 'bg-[#0B1220] border-[#0B1220] text-white'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  {slot.src ? (
                    isVideo ? (
                      <video
                        src={slot.src}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={slot.src}
                        alt={slot.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 px-4 text-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          isVideo
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-slate-100 text-[#0052CC]'
                        }`}
                      >
                        {isVideo ? (
                          <Film className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ImageIcon className="w-4 h-4" aria-hidden="true" />
                        )}
                      </div>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isVideo ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {isVideo ? 'Trailer Video' : 'Image Slot'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-0.5 px-0.5">
                  <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {slot.indexLabel} · {slot.subtitle}
                  </p>
                  <p className="font-display font-bold text-sm text-[#0B1220] leading-snug">
                    {slot.title}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
