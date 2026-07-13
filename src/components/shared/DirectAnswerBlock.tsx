import { Sparkles } from "lucide-react";

interface DirectAnswerBlockProps {
  /** The question or topic — usually mirrors the surrounding H2. */
  question?: string;
  /** One or two sentence direct answer. Keep under ~50 words for AEO. */
  answer: string;
  className?: string;
}

/**
 * Short "direct answer" block placed beneath a question-style heading.
 * Optimises the page for Answer Engine / AI Overviews without hidden text.
 */
export function DirectAnswerBlock({ question, answer, className }: DirectAnswerBlockProps) {
  return (
    <aside
      className={`rounded-2xl border border-brand/25 bg-brand/5 p-5 dark:bg-brand/10 ${className ?? ""}`}
    >
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-strong dark:text-brand">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        Direct answer{question ? " — " + question : ""}
      </p>
      <p className="mt-2 text-base leading-relaxed text-foreground">{answer}</p>
    </aside>
  );
}
