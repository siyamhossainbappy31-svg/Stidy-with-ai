import { useEffect, useState } from "react";
import { ArrowRight, Terminal } from "lucide-react";

interface BootSequenceProps {
  onComplete: () => void;
}

const BOOT_LINES = [
  { text: "Initializing Study with AI workspace", tag: "OK" },
  { text: "Loading all-subject tutor engine (Bangla & English)", tag: "OK" },
  { text: "Preparing secure serverless connection (/api/ask)", tag: "OK" },
  { text: "Welcome to Study with AI — ready for any question", tag: "READY" },
];

export function BootSequence({ onComplete }: BootSequenceProps) {
  const [visibleCount, setVisibleCount] = useState(1);
  const [exiting, setExiting] = useState(false);

  const finish = () => {
    setExiting(true);
    window.setTimeout(onComplete, 220);
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      onComplete();
      return;
    }

    const timers: number[] = [];
    BOOT_LINES.forEach((_, idx) => {
      if (idx === 0) return;
      timers.push(
        window.setTimeout(() => {
          setVisibleCount(idx + 1);
        }, idx * 420)
      );
    });

    // Auto-enter shortly after final line appears
    timers.push(
      window.setTimeout(() => {
        finish();
      }, BOOT_LINES.length * 420 + 620)
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const progressPct = Math.round((visibleCount / BOOT_LINES.length) * 100);

  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 transition-opacity duration-200 ${
        exiting ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Study with AI boot sequence"
    >
      <div className="absolute inset-0 bg-[#050914]/82" />

      <div className="relative w-full max-w-lg rounded-xl border border-cyan-400/25 bg-[#081226]/95 p-6 sm:p-7 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-700/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-400/10 text-cyan-300">
              <Terminal className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="font-mono-heading text-lg font-semibold tracking-tight text-slate-100 truncate">
                Study with AI
              </h1>
              <p className="text-xs text-slate-400 truncate">
                Connecting study terminal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={finish}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-600/70 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Skip</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3 font-mono-heading text-xs sm:text-[13px] min-h-[124px]">
          {BOOT_LINES.slice(0, visibleCount).map((line, index) => (
            <div
              key={line.text}
              className="flex items-baseline justify-between gap-3 text-slate-200"
            >
              <span className="truncate">
                <span className="text-cyan-400 mr-2" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}.
                </span>
                {line.text}
              </span>
              <span
                className={`shrink-0 tabular-nums text-[11px] font-semibold ${
                  line.tag === "READY" ? "text-amber-300" : "text-cyan-300"
                }`}
              >
                {line.tag}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-bangla">সার্ভার প্রস্তুত হচ্ছে...</span>
            <span className="font-mono-heading tabular-nums text-cyan-300">
              {progressPct}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-transform duration-300 ease-out origin-left"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        </div>

        <p className="mt-4 text-[11px] text-slate-400 font-mono-heading">
          Press Esc or Enter to enter immediately
        </p>
      </div>
    </div>
  );
}
