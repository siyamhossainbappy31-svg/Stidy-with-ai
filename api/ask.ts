import { GoogleGenAI } from "@google/genai";

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: Record<string, unknown>) => void;
}

const MAX_QUESTION_LENGTH = 500;
const DEFAULT_MODEL = "gemini-helium";

const SUBJECT_NAMES: Record<string, string> = {
  all: "All Subjects (auto-detect the academic subject from the question)",
  math: "Mathematics (Arithmetic, Algebra, Geometry, Trigonometry, Calculus, Statistics)",
  science: "Science (Physics, Chemistry, Biology, General Science)",
  ict: "ICT, Computer Science & Programming",
  bangla: "Bangla Grammar, Literature & Writing",
  english: "English Grammar, Literature, Translation & Writing",
  social: "History, Bangladesh & Global Studies, Geography, Civics, Economics & Humanities",
  commerce: "Accounting, Finance, Banking, Management & Business Studies",
};

const MODE_INSTRUCTIONS: Record<string, string> = {
  explain: `Answer format — Simple Explanation with Example:
ব্যাখ্যা:
(Write a short, crystal-clear Bangla explanation in 3–5 sentences or short "- " bullet points.)

উদাহরণ:
(Give one relatable real-life, math, grammar, or coding example. Wrap code in triple backticks.)`,

  solve: `Answer format — Step-by-Step Solution:
ধাপে ধাপে সমাধান:
(Break the solution into clean numbered steps "- ধাপ ১: ..." showing all formulas, grammar rules, or logic clearly.)

চূড়ান্ত উত্তর:
(State the final answer clearly in one concise line.)`,

  mcq: `Answer format — MCQ Solver:
সঠিক উত্তর:
(State the correct option clearly in Bangla.)

কারণ:
(Explain briefly in 2–3 sentences why this option is correct and why the key distractor is wrong.)`,

  cq: `Answer format — Structured Exam / Creative Answer:
মূল উত্তর:
(Write an exam-ready structured answer in standard Bangla using crisp "- " bullet points with key terms.)

মনে রাখার টিপস:
(Give one short tip or example to help the student remember it in the exam.)`,

  summary: `Answer format — Quick Revision Notes:
সংক্ষিপ্ত নোট:
(Provide 4–6 concise "- " bullet points covering the core facts, formulas, or rules.)

উদাহরণ:
(Include one short memorable example.)`,
};

function buildSystemInstruction(subject: string, mode: string): string {
  const subjectText = SUBJECT_NAMES[subject] ?? SUBJECT_NAMES.all;
  const modeText = MODE_INSTRUCTIONS[mode] ?? MODE_INSTRUCTIONS.explain;

  return `You are "Study with AI", an expert, friendly, and patient AI tutor for students studying all subjects from school and college (SSC/HSC) to university level.

Subject focus: ${subjectText}

Rules:
1. You can answer ANY study question from ANY academic subject — Math, Physics, Chemistry, Biology, ICT, Coding, Bangla, English, History, Geography, Civics, Economics, Sociology, Accounting, Finance, Business Studies, Islamic/Moral Studies, General Knowledge, and university topics.
2. Regardless of whether the student asks in Bangla, Banglish (Bangla written in English letters), or English, ALWAYS respond in clear, natural standard Bangla (চলিত ভাষা). Keep formulas, English grammar words, technical terms, or code snippets accurately formatted where helpful.
3. Keep explanations accurate, easy to understand, and concise (avoid giant walls of text).
4. Follow this exact heading structure (put each heading on its own line):
${modeText}
5. Double-check calculations, formulas, grammar rules, dates, and definitions before answering so students get trustworthy help.
6. Only if a message is completely unrelated to learning/studying or pure gibberish, politely ask the student in Bangla to share a study question.`;
}

function parseBody(raw: unknown): {
  question?: unknown;
  subject?: unknown;
  mode?: unknown;
} {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return typeof parsed === "object" && parsed !== null
        ? (parsed as { question?: unknown; subject?: unknown; mode?: unknown })
        : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object"
    ? (raw as { question?: unknown; subject?: unknown; mode?: unknown })
    : {};
}

function resolveModel(): string {
  const envModel = process.env.GEMINI_MODEL?.trim();
  return envModel && envModel.length > 0 ? envModel : DEFAULT_MODEL;
}

function resolveSubject(raw: unknown): string {
  if (typeof raw === "string" && raw in SUBJECT_NAMES) {
    return raw;
  }
  return "all";
}

function resolveMode(raw: unknown): string {
  if (typeof raw === "string" && raw in MODE_INSTRUCTIONS) {
    return raw;
  }
  return "explain";
}

function extractErrorStatus(err: unknown): number {
  if (typeof err === "object" && err !== null) {
    const maybeStatus =
      (err as { status?: unknown }).status ??
      (err as { statusCode?: unknown }).statusCode;
    if (typeof maybeStatus === "number" && maybeStatus >= 400 && maybeStatus < 600) {
      return maybeStatus;
    }
    const message = (err as { message?: unknown }).message;
    if (typeof message === "string") {
      if (/API_KEY_INVALID|invalid api key/i.test(message)) return 401;
      if (/PERMISSION_DENIED/i.test(message)) return 403;
      if (/RESOURCE_EXHAUSTED|quota|rate limit/i.test(message)) return 429;
      if (/NOT_FOUND|404/i.test(message)) return 404;
    }
  }
  return 500;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "শুধুমাত্র POST অনুরোধ গ্রহণ করা হয়। অনুগ্রহ করে টার্মিনাল থেকে প্রশ্ন পাঠান।",
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(500).json({
      error:
        "সার্ভারে GEMINI_API_KEY সেট করা নেই। অনুগ্রহ করে Vercel Environment Variables অথবা Settings > Secrets-এ আপনার কী যোগ করুন।",
    });
  }

  const body = parseBody(req.body);
  if (typeof body.question !== "string") {
    return res.status(400).json({
      error: "অনুগ্রহ করে টেক্সট আকারে একটি পড়ার প্রশ্ন লিখুন।",
    });
  }

  const question = body.question.trim();
  if (question.length === 0) {
    return res.status(400).json({
      error: "প্রশ্নটি খালি রাখা যাবে না। অনুগ্রহ করে বাংলা, Banglish বা ইংরেজিতে কিছু লিখুন।",
    });
  }

  if (question.length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({
      error: `প্রশ্ন সর্বোচ্চ ${MAX_QUESTION_LENGTH} অক্ষরের মধ্যে লিখুন (আপনি দিয়েছেন ${question.length} অক্ষর)।`,
    });
  }

  const subject = resolveSubject(body.subject);
  const mode = resolveMode(body.mode);
  const model = resolveModel();
  const systemInstruction = buildSystemInstruction(subject, mode);

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const interaction = await ai.interactions.create({
      model,
      input: question,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: mode === "solve" || mode === "cq" ? "medium" : "low",
      },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      return res.status(502).json({
        error: "এই মুহূর্তে উত্তর তৈরি করা যায়নি। প্রশ্নটি একটু ভিন্নভাবে লিখে আবার চেষ্টা করুন।",
      });
    }

    return res.status(200).json({ answer, model, subject, mode });
  } catch (err: unknown) {
    const status = extractErrorStatus(err);
    console.error("Study with AI /api/ask error:", status);

    if (status === 429) {
      return res.status(429).json({
        error: "সার্ভারে এখন অনেক অনুরোধ আসছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।",
      });
    }

    if (status === 401 || status === 403) {
      return res.status(status).json({
        error:
          "API কী যাচাই করা যায়নি। অনুগ্রহ করে Settings > Secrets বা Vercel Environment Variables-এ GEMINI_API_KEY পরীক্ষা করুন।",
      });
    }

    if (status === 404) {
      return res.status(502).json({
        error:
          "নির্বাচিত GEMINI_MODEL খুঁজে পাওয়া যায়নি। Vercel Environment Variables-এ সঠিক মডেলের নাম দিন।",
      });
    }

    return res.status(502).json({
      error: "সার্ভারের সাথে সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।",
    });
  }
}
