import { useEffect } from "react";
import { X } from "lucide-react";

interface DeployGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    title: "১. কোড GitHub-এ আপলোড করুন",
    body: "এই প্রজেক্টের সব ফাইল আপনার একটি GitHub Repository-তে Push করুন। .env ফাইল কখনোই GitHub-এ আপলোড করবেন না।",
  },
  {
    title: "২. Vercel-এ Import করুন",
    body: "vercel.com-এ GitHub অ্যাকাউন্ট দিয়ে লগইন করে Add New → Project সিলেক্ট করুন এবং আপনার Study with AI রিপোজিটরি Import করুন।",
  },
  {
    title: "৩. Environment Variables যোগ করুন",
    body: "Project Settings → Environment Variables-এ গিয়ে GEMINI_API_KEY (আপনার Gemini API Key) এবং চাইলে GEMINI_MODEL (যেমন: gemini-helium) যোগ করুন।",
  },
  {
    title: "৪. Deploy বাটনে ক্লিক করুন",
    body: "Vercel নিজে থেকেই Vite ফ্রন্টএন্ড বিল্ড করবে এবং /api/ask Serverless Function চালু করে দেবে (ফ্রি Hobby প্ল্যানেই চলে)।",
  },
];

export function DeployGuideModal({ open, onClose }: DeployGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deploy-guide-title"
    >
      <div
        className="absolute inset-0 bg-[#040812]/80"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-xl max-h-[85dvh] overflow-y-auto terminal-scroll rounded-2xl border border-cyan-400/25 bg-[#081226]/98 p-6 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-700/60">
          <div>
            <h2
              id="deploy-guide-title"
              className="font-mono-heading text-lg font-semibold text-slate-100"
            >
              Vercel Deploy Guide
            </h2>
            <p className="font-bangla text-sm text-slate-300 mt-0.5">
              GitHub থেকে ফ্রি Vercel Hobby প্ল্যানে ডেপ্লয় করার সহজ ধাপসমূহ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-600/70 bg-slate-800/70 text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 cursor-pointer"
            aria-label="Close deploy guide"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-5 space-y-4">
          {STEPS.map((step) => (
            <li
              key={step.title}
              className="rounded-xl border border-slate-700/60 bg-[#0c1a33]/70 p-4 space-y-1.5"
            >
              <h3 className="font-bangla text-[15px] font-semibold text-cyan-200">
                {step.title}
              </h3>
              <p className="font-bangla text-sm leading-relaxed text-slate-200">
                {step.body}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-5 rounded-xl border border-amber-400/30 bg-amber-950/25 p-4 space-y-1.5">
          <p className="font-mono-heading text-xs font-semibold text-amber-300">
            Environment Variables
          </p>
          <pre className="font-mono-heading text-xs text-slate-100 overflow-x-auto leading-relaxed">
{`GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-helium`}
          </pre>
        </div>
      </div>
    </div>
  );
}
