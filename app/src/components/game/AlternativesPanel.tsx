"use client";

import { ClickableNotation } from "./ClickableNotation";
import { AlternativeAnalysis } from "@/types/game";

interface AlternativesPanelProps {
  alternatives: AlternativeAnalysis[];
}

const ASSESSMENT_STYLES: Record<
  AlternativeAnalysis["assessment"],
  { bg: string; text: string; label: string }
> = {
  best: { bg: "bg-green-100 dark:bg-green-900", text: "text-green-800 dark:text-green-200", label: "Best" },
  good: { bg: "bg-blue-100 dark:bg-blue-900", text: "text-blue-800 dark:text-blue-200", label: "OK" },
  dubious: { bg: "bg-yellow-100 dark:bg-yellow-900", text: "text-yellow-800 dark:text-yellow-200", label: "?" },
  bad: { bg: "bg-red-100 dark:bg-red-900", text: "text-red-800 dark:text-red-200", label: "Bad" },
};

export function AlternativesPanel({ alternatives }: AlternativesPanelProps) {
  if (!alternatives || alternatives.length === 0) return null;

  return (
    <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
        Alternative Moves
      </h4>
      <div className="space-y-3">
        {alternatives.map((alt) => {
          const style = ASSESSMENT_STYLES[alt.assessment];
          // Extract the destination square for highlighting
          const destSquare = alt.san.replace(/[+#x=QRBN]/g, "").slice(-2);

          return (
            <div key={alt.san} className="flex items-start gap-2">
              <span
                className={`shrink-0 px-2 py-0.5 rounded text-xs font-medium ${style.bg} ${style.text}`}
              >
                {style.label}
              </span>
              <div className="text-sm text-gray-600 dark:text-gray-300">
                <ClickableNotation
                  fen={alt.fen}
                  highlights={[destSquare]}
                  caption={`${alt.fullNotation}`}
                >
                  <span className="font-mono font-semibold">{alt.fullNotation}</span>
                </ClickableNotation>
                <span className="mx-1">—</span>
                <span className="italic">{alt.quote}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
