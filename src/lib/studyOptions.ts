export type SubjectId =
  | "all"
  | "math"
  | "science"
  | "ict"
  | "bangla"
  | "english"
  | "social"
  | "commerce";

export type StudyModeId = "explain" | "solve" | "mcq" | "cq" | "summary";

export interface SubjectOption {
  id: SubjectId;
  label: string;
  enLabel: string;
}

export interface StudyModeOption {
  id: StudyModeId;
  label: string;
  hint: string;
}

export const SUBJECT_OPTIONS: SubjectOption[] = [
  { id: "all", label: "সব বিষয়", enLabel: "All Subjects" },
  { id: "math", label: "গণিত", enLabel: "Math" },
  { id: "science", label: "বিজ্ঞান", enLabel: "Science" },
  { id: "ict", label: "ICT ও কোডিং", enLabel: "ICT & Coding" },
  { id: "bangla", label: "বাংলা", enLabel: "Bangla" },
  { id: "english", label: "ইংরেজি", enLabel: "English" },
  { id: "social", label: "ইতিহাস ও সমাজ", enLabel: "Humanities" },
  { id: "commerce", label: "ব্যবসা ও হিসাব", enLabel: "Commerce" },
];

export const STUDY_MODE_OPTIONS: StudyModeOption[] = [
  { id: "explain", label: "সহজ ব্যাখ্যা", hint: "ব্যাখ্যা ও উদাহরণ" },
  { id: "solve", label: "ধাপে সমাধান", hint: "অংক বা সমস্যা সমাধান" },
  { id: "mcq", label: "MCQ উত্তর", hint: "সঠিক উত্তর ও কারণ" },
  { id: "cq", label: "সৃজনশীল / বড়", hint: "পরীক্ষার উপযোগী উত্তর" },
  { id: "summary", label: "সংক্ষিপ্ত নোট", hint: "রিভিশন পয়েন্টস" },
];

export const SAMPLE_QUESTIONS_BY_SUBJECT: Record<
  SubjectId,
  Array<{ text: string; mode: StudyModeId }>
> = {
  all: [
    { text: "সালোকসংশ্লেষণ (Photosynthesis) কী?", mode: "explain" },
    { text: "x² - 5x + 6 = 0 সমীকরণটি সমাধান করো", mode: "solve" },
    { text: "JavaScript-এ loop কীভাবে কাজ করে?", mode: "explain" },
    { text: "সন্ধি ও সমাসের মধ্যে পার্থক্য কী?", mode: "summary" },
    { text: "Active থেকে Passive voice করার নিয়ম কী?", mode: "explain" },
    { text: "ডেবিট ও ক্রেডিট নির্ণয়ের সহজ নিয়ম কী?", mode: "explain" },
  ],
  math: [
    { text: "x² - 5x + 6 = 0 সমীকরণটি সমাধান করো", mode: "solve" },
    { text: "পিথাগোরাসের উপপাদ্যটি সহজভাবে বোঝাও", mode: "explain" },
    { text: "sin²θ + cos²θ = 1 কেন হয়?", mode: "solve" },
  ],
  science: [
    { text: "সালোকসংশ্লেষণ (Photosynthesis) কী?", mode: "explain" },
    { text: "নিউটনের দ্বিতীয় সূত্র উদাহরণসহ বোঝাও", mode: "explain" },
    { text: "অ্যাসিড ও ক্ষারের মধ্যে পার্থক্য কী?", mode: "summary" },
  ],
  ict: [
    { text: "JavaScript-এ loop কীভাবে কাজ করে?", mode: "explain" },
    { text: "Binary থেকে Decimal-এ রূপান্তর: (10110)₂ = ?", mode: "solve" },
    { text: "HTML ও CSS-এর মধ্যে পার্থক্য কী?", mode: "summary" },
  ],
  bangla: [
    { text: "সন্ধি ও সমাসের মধ্যে পার্থক্য কী?", mode: "summary" },
    { text: "কারক কাকে বলে? উদাহরণ দাও", mode: "explain" },
    { text: "ভাবসম্প্রসারণ লেখার নিয়ম কী?", mode: "cq" },
  ],
  english: [
    { text: "Active থেকে Passive voice করার নিয়ম কী?", mode: "explain" },
    { text: "Present Perfect আর Past Simple-এর পার্থক্য কী?", mode: "summary" },
    { text: "Change into indirect speech: He said, \"I am reading.\"", mode: "solve" },
  ],
  social: [
    { text: "১৯৫২ সালের ভাষা আন্দোলনের গুরুত্ব কী?", mode: "cq" },
    { text: "চাহিদা ও যোগান (Demand & Supply) কীভাবে কাজ করে?", mode: "explain" },
    { text: "গণতন্ত্রের মূল বৈশিষ্ট্যগুলো কী কী?", mode: "summary" },
  ],
  commerce: [
    { text: "ডেবিট ও ক্রেডিট নির্ণয়ের সহজ নিয়ম কী?", mode: "explain" },
    { text: "সম্পদ = দায় + মালিকানাস্বত্ব উদাহরণসহ বোঝাও", mode: "solve" },
    { text: "বাজেট ও হিসাববিজ্ঞানের পার্থক্য কী?", mode: "summary" },
  ],
};

export function getSubjectLabel(id: SubjectId): string {
  return SUBJECT_OPTIONS.find((s) => s.id === id)?.label ?? "সব বিষয়";
}

export function getModeLabel(id: StudyModeId): string {
  return STUDY_MODE_OPTIONS.find((m) => m.id === id)?.label ?? "সহজ ব্যাখ্যা";
}
