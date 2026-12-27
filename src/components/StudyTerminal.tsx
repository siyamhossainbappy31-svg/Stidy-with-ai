import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  RotateCcw,
  Send,
  Terminal,
  Trash2,
} from "lucide-react";
import { AnswerContent } from "./AnswerContent";
import {
  SAMPLE_QUESTIONS_BY_SUBJECT,
  STUDY_MODE_OPTIONS,
  SUBJECT_OPTIONS,
  getModeLabel,
  getSubjectLabel,
  type StudyModeId,
  type SubjectId,
} from "../lib/studyOptions";

const MAX_CHARS = 500;

interface StudyEntry {
  id: string;
  question: string;
  answer: string;
  subject: SubjectId;
  mode: StudyModeId;
  createdAt: string;
}

function formatTime(): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date());
  } catch {
    return "";
  }
}

export function StudyTerminal() {
  const [question, setQuestion] = useState("");
  const [subject, setSubject] = useState<SubjectId>("all");
  const [mode, setMode] = useState<StudyModeId>("explain");
  const [entries, setEntries] = useState<StudyEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailed, setLastFailed] = useState<{
    question: string;
    subject: SubjectId;
    mode: StudyModeId;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [entries.length, loading, errorMsg]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const charCount = question.length;
  const isNearLimit = charCount >= 450;
  const isAtLimit = charCount >= MAX_CHARS;
  const samples = SAMPLE_QUESTIONS_BY_SUBJECT[subject];

  const askServer = async (
    rawQuestion: string,
    targetSubject: SubjectId = subject,
    targetMode: StudyModeId = mode
  ) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      setErrorMsg("অনুগ্রহ করে আগে একটি প্রশ্ন লিখুন।");
      setLastFailed(null);
      textareaRef.current?.focus();
      return;
    }

    if (trimmed.length > MAX_CHARS) {
      setErrorMsg(`প্রশ্ন সর্বোচ্চ ${MAX_CHARS} অক্ষরের মধ্যে হতে হবে।`);
      setLastFailed(null);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setLastFailed(null);

    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          subject: targetSubject,
          mode: targetMode,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok || !data.answer) {
        throw new Error(
          data.error ||
            "এই মুহূর্তে উত্তর পাওয়া যায়নি। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।"
        );
      }

      const newEntry: StudyEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        question: trimmed,
        answer: data.answer,
        subject: targetSubject,
        mode: targetMode,
        createdAt: formatTime(),
      };

      setEntries((prev) => [...prev, newEntry]);
      setQuestion("");
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।";
      setErrorMsg(message);
      setLastFailed({
        question: trimmed,
        subject: targetSubject,
        mode: targetMode,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loading) {
      void askServer(question, subject, mode);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!loading && question.trim().length > 0) {
        void askServer(question, subject, mode);
      }
    }
  };

  const handleQuickFollowUp = (
    entry: StudyEntry,
    kind: "simpler" | "example" | "mcq"
  ) => {
    if (loading) return;
    const base = entry.question.slice(0, 320);
    if (kind === "simpler") {
      void askServer(`এটি আরও সহজ করে বোঝাও: ${base}`, entry.subject, "explain");
    } else if (kind === "example") {
      void askServer(
        `এটির আরেকটি সহজ বাস্তব উদাহরণ দাও: ${base}`,
        entry.subject,
        "explain"
      );
    } else {
      void askServer(
        `এই বিষয়ের ওপর একটি MCQ প্রশ্ন ও উত্তর দাও: ${base}`,
        entry.subject,
        "mcq"
      );
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      document.body.removeChild(helper);
    }
    setCopiedId(id);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 2000);
  };

  const handleClear = () => {
    setEntries([]);
    setErrorMsg(null);
    setLastFailed(null);
    setCopiedId(null);
    textareaRef.current?.focus();
  };

  return (
    <section
      aria-label="Study with AI Terminal"
      className="terminal-glass relative flex w-full max-w-[860px] flex-col rounded-2xl border border-cyan-400/25 overflow-hidden max-h-[calc(100dvh-5.5rem)] sm:max-h-[calc(100dvh-6.75rem)]"
    >
      {/* Terminal header */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-700/60 bg-[#060e20]/70 px-4 py-3 sm:px-6 sm:py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
            <Terminal className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-mono-heading text-sm sm:text-base font-semibold tracking-tight text-slate-100 truncate">
              Study with AI
            </h1>
            <p className="text-xs text-slate-400 truncate font-bangla">
              সব বিষয় · Bangla, Banglish ও English প্রশ্ন · সহজ সমাধান
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClear}
          disabled={entries.length === 0 && !errorMsg}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-600/70 bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-200 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="Clear terminal"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear</span>
        </button>
      </div>

      {/* Subject filter bar (interactive buttons) */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-700/50 bg-[#050c1b]/75 px-4 py-2 sm:px-6"
        role="group"
        aria-label="Select subject"
      >
        {SUBJECT_OPTIONS.map((opt) => {
          const active = subject === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSubject(opt.id)}
              className={`min-h-[34px] rounded-md px-2.5 py-1 font-bangla text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 cursor-pointer ${
                active
                  ? "bg-cyan-400/20 text-cyan-200 ring-1 ring-inset ring-cyan-400/45"
                  : "text-slate-300 hover:bg-slate-800/80 hover:text-slate-100"
              }`}
              aria-pressed={active}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable conversation area */}
      <div className="terminal-scroll flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-5 space-y-6 min-h-[220px] sm:min-h-[290px]">
        {entries.length === 0 && !loading && !errorMsg && (
          <div className="flex flex-col items-start justify-center py-2 sm:py-5 space-y-4">
            <div className="space-y-1.5">
              <h2 className="font-mono-heading text-xl sm:text-2xl font-semibold tracking-tight text-slate-100 [text-wrap:balance]">
                All subjects. Every study question.
              </h2>
              <p className="font-bangla text-[15px] sm:text-base leading-relaxed text-slate-300 max-w-[62ch]">
                গণিত, বিজ্ঞান, ICT, বাংলা, ইংরেজি, ইতিহাস, অর্থনীতি বা হিসাববিজ্ঞান — যেকোনো বিষয়ের যেকোনো প্রশ্ন লিখো Bangla, Banglish বা English-এ।
              </p>
            </div>

            <div className="w-full space-y-2">
              <p className="text-xs text-slate-400 font-bangla">
                {getSubjectLabel(subject)} থেকে নমুনা প্রশ্ন চেষ্টা করো
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {samples.map((sample) => (
                  <button
                    key={sample.text}
                    type="button"
                    onClick={() => {
                      setMode(sample.mode);
                      setQuestion(sample.text);
                      void askServer(sample.text, subject, sample.mode);
                    }}
                    className="min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0b1730]/75 px-3.5 py-2.5 text-left font-bangla text-sm leading-snug text-slate-200 transition-colors hover:border-cyan-400/50 hover:bg-cyan-400/10 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 cursor-pointer"
                  >
                    <span className="block">{sample.text}</span>
                    <span className="mt-1 block text-[11px] text-slate-400">
                      {getModeLabel(sample.mode)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {entries.map((entry) => {
          const isCopied = copiedId === entry.id;
          return (
            <article key={entry.id} className="space-y-3">
              {/* Student prompt */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-bangla">
                    <span className="font-mono-heading text-amber-300 font-semibold">
                      You
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{getSubjectLabel(entry.subject)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getModeLabel(entry.mode)}</span>
                    {entry.createdAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-heading tabular-nums">
                          {entry.createdAt}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="font-bangla text-[15px] sm:text-base font-medium text-amber-100/95 leading-relaxed whitespace-pre-wrap break-words">
                    {entry.question}
                  </p>
                </div>
              </div>

              {/* Assistant Bangla answer */}
              <div className="rounded-xl border border-cyan-400/20 bg-[#09152c]/80 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-700/50">
                  <span className="font-mono-heading text-xs font-semibold text-cyan-300">
                    Study with AI
                  </span>

                  <button
                    type="button"
                    onClick={() => handleCopy(entry.id, entry.answer)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer ${
                      isCopied
                        ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200"
                        : "border-slate-600/70 bg-slate-800/60 text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200"
                    }`}
                    aria-label="Copy answer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <AnswerContent text={entry.answer} />

                {/* Quick study follow-up controls */}
                <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-700/40">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickFollowUp(entry, "simpler")}
                    className="min-h-[34px] rounded-md border border-slate-700/80 bg-slate-800/50 px-2.5 py-1 font-bangla text-xs text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    আরও সহজে বোঝাও
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickFollowUp(entry, "example")}
                    className="min-h-[34px] rounded-md border border-slate-700/80 bg-slate-800/50 px-2.5 py-1 font-bangla text-xs text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    আরেকটি উদাহরণ
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickFollowUp(entry, "mcq")}
                    className="min-h-[34px] rounded-md border border-slate-700/80 bg-slate-800/50 px-2.5 py-1 font-bangla text-xs text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-200 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    MCQ বানাও
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-cyan-400/20 bg-[#09152c]/70 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center gap-2 font-mono-heading text-xs text-cyan-300">
              <span>Processing question</span>
              <span className="terminal-cursor text-amber-300" aria-hidden="true">
                _
              </span>
            </div>
            <p className="font-bangla text-sm text-slate-300">
              {getSubjectLabel(subject)} · {getModeLabel(mode)} — উত্তর তৈরি করা হচ্ছে...
            </p>
            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="loading-sweep h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 to-amber-400" />
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-amber-400/40 bg-amber-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertCircle
                className="h-5 w-5 shrink-0 text-amber-300 mt-0.5"
                aria-hidden="true"
              />
              <p className="font-bangla text-sm sm:text-[15px] leading-relaxed text-amber-100">
                {errorMsg}
              </p>
            </div>

            {lastFailed && (
              <button
                type="button"
                onClick={() =>
                  void askServer(
                    lastFailed.question,
                    lastFailed.subject,
                    lastFailed.mode
                  )
                }
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Input composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-700/60 bg-[#060e20]/84 p-3.5 sm:p-5 space-y-2.5"
      >
        {/* Question type / answer mode selector */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Select answer format"
        >
          {STUDY_MODE_OPTIONS.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                title={opt.hint}
                className={`min-h-[32px] rounded-md px-2.5 py-1 font-bangla text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer ${
                  active
                    ? "bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-400/50"
                    : "text-slate-400 hover:bg-slate-800/75 hover:text-slate-200"
                }`}
                aria-pressed={active}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <label htmlFor="study-question-input" className="sr-only">
          আপনার পড়াশোনার প্রশ্ন লিখুন (বাংলা, Banglish বা ইংরেজিতে, সর্বোচ্চ ৫০০ অক্ষর)
        </label>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
          <textarea
            ref={textareaRef}
            id="study-question-input"
            value={question}
            onChange={(e) => {
              const next = e.target.value.slice(0, MAX_CHARS);
              setQuestion(next);
              if (errorMsg) setErrorMsg(null);
            }}
            onKeyDown={handleKeyDown}
            maxLength={MAX_CHARS}
            rows={2}
            disabled={loading}
            placeholder="যেকোনো বিষয়ের প্রশ্ন লেখো... (যেমন: x² - 5x + 6 = 0 / Ohm's law কী?)"
            className="flex-1 resize-none rounded-xl border border-slate-600/80 bg-[#040a16]/95 px-4 py-3 font-bangla text-[15px] leading-relaxed text-slate-100 placeholder:text-slate-400 transition-colors focus:border-cyan-400/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40 disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={loading || question.trim().length === 0}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 font-mono-heading text-sm font-semibold text-[#04101f] transition-colors hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? "Sending..." : "Ask"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-400 font-bangla">
            Enter চেপে পাঠাও · Shift+Enter নতুন লাইন
          </span>
          <span
            className={`font-mono-heading tabular-nums shrink-0 ${
              isAtLimit
                ? "text-amber-300 font-semibold"
                : isNearLimit
                ? "text-amber-300/90"
                : "text-slate-400"
            }`}
            aria-live="polite"
          >
            {charCount} / {MAX_CHARS}
          </span>
        </div>
      </form>
    </section>
  );
}
