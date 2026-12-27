import { useState } from "react";
import { ServerRoomCanvas } from "./components/ServerRoomCanvas";
import { BootSequence } from "./components/BootSequence";
import { StudyTerminal } from "./components/StudyTerminal";
import { DeployGuideModal } from "./components/DeployGuideModal";

export default function App() {
  const [bootDone, setBootDone] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[#050914] text-slate-100">
      {/* Immersive 3D coding server room background */}
      <ServerRoomCanvas />

      {/* Foreground semantic layout */}
      <div className="relative z-10 flex min-h-dvh w-full flex-col">
        {/* Clean single-row top bar */}
        <header className="flex items-center justify-between gap-8 px-4 py-3 sm:px-8 sm:py-4">
          <a
            href="/"
            className="font-mono-heading text-base sm:text-lg font-semibold tracking-tight text-slate-100 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 rounded"
          >
            Study with AI
          </a>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-cyan-400/30 bg-[#081327]/85 px-3.5 py-2 font-mono-heading text-xs font-medium text-cyan-200 transition-colors hover:border-cyan-300/60 hover:bg-cyan-400/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Deploy Guide
          </button>
        </header>

        {/* Centered glassy terminal stage */}
        <main className="flex flex-1 items-center justify-center px-3 pb-4 pt-1 sm:px-6 sm:pb-6">
          <StudyTerminal />
        </main>
      </div>

      {/* Short, skippable boot sequence */}
      {!bootDone && <BootSequence onComplete={() => setBootDone(true)} />}

      {/* Bangla Vercel deployment instructions modal */}
      <DeployGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
