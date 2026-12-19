'use client';

import { useEffect, useState } from 'react';

const PRELOAD_GLB_ASSETS = [
  '/assets/service/man-in-t-shirt-rigged.glb',
  '/assets/service/business-woman.glb',
];

const MAX_WAIT_MS = 7000;
const SHOW_SKIP_AFTER_MS = 2500;

export function PageLoader() {
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('Preparing 3D Studio Assets');
  const [showSkip, setShowSkip] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const dismiss = () => {
    setProgress(100);
    setStatusLabel('Ready');
    setIsFadingOut(true);
    window.setTimeout(() => setIsDismissed(true), 420);
  };

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const skipTimer = window.setTimeout(() => {
      if (!cancelled) setShowSkip(true);
    }, SHOW_SKIP_AFTER_MS);

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) dismiss();
    }, MAX_WAIT_MS);

    const preloadAssets = async () => {
      try {
        const totals = new Array<number>(PRELOAD_GLB_ASSETS.length).fill(0);
        const loaded = new Array<number>(PRELOAD_GLB_ASSETS.length).fill(0);

        const updateProgress = () => {
          if (cancelled) return;
          const totalBytes = totals.reduce((a, b) => a + b, 0);
          const loadedBytes = loaded.reduce((a, b) => a + b, 0);
          if (totalBytes > 0) {
            const pct = Math.min(99, Math.round((loadedBytes / totalBytes) * 100));
            setProgress((prev) => (pct > prev ? pct : prev));
          }
        };

        await Promise.all(
          PRELOAD_GLB_ASSETS.map(async (url, idx) => {
            try {
              const res = await fetch(url, {
                signal: controller.signal,
                cache: 'force-cache',
              });
              if (!res.ok) return;

              const contentLength = Number(res.headers.get('content-length') || 0);
              if (contentLength > 0) totals[idx] = contentLength;

              if (!res.body) {
                await res.arrayBuffer();
                if (totals[idx] === 0) totals[idx] = 1;
                loaded[idx] = totals[idx];
                updateProgress();
                return;
              }

              const reader = res.body.getReader();
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value) {
                  loaded[idx] += value.byteLength;
                  if (totals[idx] < loaded[idx]) totals[idx] = loaded[idx];
                  updateProgress();
                }
              }
            } catch {
              // Ignore individual fetch/abort errors; safety fallback handles reveal
            }
          })
        );

        if (!cancelled) {
          dismiss();
        }
      } catch {
        if (!cancelled) dismiss();
      }
    };

    void preloadAssets();

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(skipTimer);
      window.clearTimeout(safetyTimer);
    };
  }, []);

  if (isDismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading 3D studio assets"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF7F2] text-[#23121B] px-6 transition-opacity duration-400 ease-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Architectural Radial Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(600px circle at 50% 45%, rgba(95, 21, 54, 0.06), rgba(234, 220, 185, 0.14) 45%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        <span className="font-script text-5xl sm:text-6xl leading-none text-[#5F1536]">
          PugArch
        </span>
        <span className="mt-2 text-[10px] font-mono uppercase tracking-[0.26em] text-[#6E5A52]">
          THINK. CREATE. TRANSFORM.
        </span>

        {/* Compositor-Only Progress Track */}
        <div className="mt-8 w-full h-[3px] rounded-full bg-[#E8DFD5] overflow-hidden">
          <div
            className="h-full w-full origin-left bg-gradient-to-r from-[#5F1536] via-[#8E2952] to-[#C99B63] transition-transform duration-150 ease-out will-change-transform"
            style={{ transform: `scaleX(${Math.max(0.06, progress / 100)})` }}
          />
        </div>

        <div className="mt-3 w-full flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E5A52]">
          <span>{statusLabel}</span>
          <span className="tabular-nums font-semibold text-[#5F1536]">{progress}%</span>
        </div>

        {showSkip && !isFadingOut && (
          <button
            type="button"
            onClick={dismiss}
            className="mt-6 px-4 py-1.5 rounded-full border border-[#D8C79F] bg-white/80 hover:bg-white text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-[#5F1536] transition-colors cursor-pointer"
          >
            Enter Site
          </button>
        )}
      </div>
    </div>
  );
}
