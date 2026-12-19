export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF7F2] text-[#23121B] px-6"
    >
      <div className="flex flex-col items-center text-center max-w-sm w-full">
        <span className="font-script text-5xl sm:text-6xl leading-none text-[#5F1536]">
          PugArch
        </span>
        <span className="mt-2 text-[10px] font-mono uppercase tracking-[0.26em] text-[#6E5A52]">
          THINK. CREATE. TRANSFORM.
        </span>

        <div className="mt-8 w-full h-[3px] rounded-full bg-[#E8DFD5] overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#5F1536] via-[#8E2952] to-[#C99B63] animate-pulse" />
        </div>

        <p className="mt-3 text-[11px] font-mono uppercase tracking-[0.16em] text-[#6E5A52]">
          Initializing Experience...
        </p>
      </div>
    </div>
  );
}
