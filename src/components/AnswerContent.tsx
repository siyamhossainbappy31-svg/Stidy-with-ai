interface AnswerContentProps {
  text: string;
}

interface ParsedBlock {
  kind: "heading" | "paragraph" | "list" | "code";
  content: string;
  items?: string[];
  language?: string;
}

const KNOWN_HEADINGS = new Set([
  "ব্যাখ্যা",
  "উদাহরণ",
  "ধাপে ধাপে সমাধান",
  "চূড়ান্ত উত্তর",
  "চূড়ান্ত উত্তর",
  "সঠিক উত্তর",
  "কারণ",
  "মূল উত্তর",
  "মনে রাখার টিপস",
  "সংক্ষিপ্ত নোট",
  "সারসংক্ষেপ",
]);

const AMBER_HEADINGS = new Set([
  "উদাহরণ",
  "চূড়ান্ত উত্তর",
  "চূড়ান্ত উত্তর",
  "সঠিক উত্তর",
  "মনে রাখার টিপস",
]);

function normalizeHeading(line: string): string | null {
  const cleaned = line
    .replace(/^#{1,4}\s*/, "")
    .replace(/^\*\*|\*\*$/g, "")
    .trim();
  const withoutColon = cleaned.endsWith(":")
    ? cleaned.slice(0, -1).trim()
    : cleaned;
  if (KNOWN_HEADINGS.has(withoutColon)) {
    return withoutColon;
  }
  return null;
}

function parseAnswerBlocks(raw: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const normalized = raw.replace(/\r\n/g, "\n").trim();
  const segments = normalized.split(/(```[\s\S]*?```)/g);

  for (const segment of segments) {
    if (!segment.trim()) continue;

    if (segment.startsWith("```") && segment.endsWith("```")) {
      const inner = segment.slice(3, -3);
      const newlineIdx = inner.indexOf("\n");
      const language =
        newlineIdx > -1 ? inner.slice(0, newlineIdx).trim() : "";
      const code =
        newlineIdx > -1 ? inner.slice(newlineIdx + 1).trimEnd() : inner.trim();
      blocks.push({ kind: "code", content: code, language });
      continue;
    }

    const lines = segment.split("\n");
    let listItems: string[] = [];
    let paragraphLines: string[] = [];

    const flushList = () => {
      if (listItems.length > 0) {
        blocks.push({ kind: "list", content: "", items: listItems });
        listItems = [];
      }
    };

    const flushParagraph = () => {
      if (paragraphLines.length > 0) {
        blocks.push({
          kind: "paragraph",
          content: paragraphLines.join(" ").trim(),
        });
        paragraphLines = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        flushParagraph();
        continue;
      }

      const headingText = normalizeHeading(line);
      if (headingText) {
        flushList();
        flushParagraph();
        blocks.push({
          kind: "heading",
          content: headingText,
        });
        continue;
      }

      if (/^[-*•]\s+/.test(line)) {
        flushParagraph();
        listItems.push(line.replace(/^[-*•]\s+/, "").trim());
        continue;
      }

      flushList();
      paragraphLines.push(line.replace(/\*\*/g, ""));
    }

    flushList();
    flushParagraph();
  }

  return blocks;
}

export function AnswerContent({ text }: AnswerContentProps) {
  const blocks = parseAnswerBlocks(text);

  return (
    <div className="space-y-3 font-bangla text-[15px] sm:text-base leading-[1.7] text-slate-100">
      {blocks.map((block, index) => {
        if (block.kind === "heading") {
          const isAmber = AMBER_HEADINGS.has(block.content);
          return (
            <h3
              key={`h-${index}`}
              className={`font-bangla text-sm font-semibold tracking-wide pt-1 ${
                isAmber ? "text-amber-300" : "text-cyan-300"
              }`}
            >
              {block.content}
            </h3>
          );
        }

        if (block.kind === "code") {
          return (
            <div
              key={`c-${index}`}
              className="rounded-lg border border-slate-700/80 bg-[#040914] overflow-hidden"
            >
              {block.language && (
                <div className="border-b border-slate-800 px-3 py-1.5 font-mono-heading text-[11px] text-slate-400">
                  {block.language}
                </div>
              )}
              <pre className="overflow-x-auto p-3.5 font-mono-heading text-[13px] leading-relaxed text-cyan-100">
                <code>{block.content}</code>
              </pre>
            </div>
          );
        }

        if (block.kind === "list" && block.items) {
          return (
            <ul
              key={`l-${index}`}
              className="space-y-1.5 pl-4 list-disc marker:text-cyan-400"
            >
              {block.items.map((item, idx) => (
                <li key={idx} className="text-slate-100">
                  {item.replace(/\*\*/g, "")}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`p-${index}`} className="text-slate-100 max-w-[68ch]">
            {block.content}
          </p>
        );
      })}
    </div>
  );
}
