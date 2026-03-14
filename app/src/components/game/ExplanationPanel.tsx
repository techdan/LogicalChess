"use client";

import { useEffect, useState } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { useTheme } from "@/context/ThemeContext";
import { getAnnotationForMove } from "@/lib/annotations";
import { getHalfMoveGloss, getMoveNotation } from "@/lib/chessNotation";
import { normalizeBookText } from "@/lib/text";
import { AnnotatedText } from "./AnnotatedText";

const STORAGE_KEY = "logicalchess-text-view";

type TextView = "modern" | "original";

export function ExplanationPanel() {
  const { state, currentHalfMove, annotations } = useGame();
  const { clearPreviews } = usePreviewBoard();
  const { colorTheme } = useTheme();
  const { currentMoveIndex } = state;
  const [textView, setTextView] = useState<TextView>(() => {
    if (typeof window === "undefined") {
      return "modern";
    }

    const stored = localStorage.getItem(STORAGE_KEY) as TextView | null;
    return stored === "original" ? "original" : "modern";
  });

  useEffect(() => {
    clearPreviews();
  }, [clearPreviews, currentMoveIndex, textView]);

  const handleTextViewChange = (nextView: TextView) => {
    setTextView(nextView);
    localStorage.setItem(STORAGE_KEY, nextView);
  };

  const chipClasses =
    colorTheme === "orange"
      ? "bg-gradient-to-b from-orange-50 to-orange-100 text-orange-900 border-orange-200 dark:from-orange-900 dark:to-orange-950 dark:text-orange-100 dark:border-orange-700"
      : "bg-gradient-to-b from-indigo-50 to-indigo-100 text-indigo-900 border-indigo-200 dark:from-indigo-900 dark:to-indigo-950 dark:text-indigo-100 dark:border-indigo-700";

  const toggleActiveClasses =
    colorTheme === "orange"
      ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-100 shadow-sm ring-1 ring-gray-200 dark:ring-gray-600"
      : "bg-white dark:bg-gray-700 text-indigo-600 dark:text-indigo-100 shadow-sm ring-1 ring-gray-200 dark:ring-gray-600";

  if (currentMoveIndex === -1) {
    const opening = state.game.opening;
    const openingAnnotation = getAnnotationForMove(annotations, -1);

    if (!opening) {
      return (
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <p className="text-center text-gray-500 dark:text-gray-400">
            Click a move or use the controls to view explanations.
          </p>
        </div>
      );
    }

    return (
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-600 dark:bg-gray-700">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Introduction</h3>
            <TextViewToggle
              textView={textView}
              onChange={handleTextViewChange}
              toggleActiveClasses={toggleActiveClasses}
            />
          </div>
        </div>

        <div className="p-4">
          {openingAnnotation ? (
            <AnnotatedText
              annotation={openingAnnotation}
              originalText={opening.original}
              textStyle={textView}
              contextLabel="Introduction"
            />
          ) : (
            <div className="prose prose-sm max-w-none text-gray-600 dark:text-gray-300">
              <p>{normalizeBookText(opening.original)}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!currentHalfMove) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <p className="text-center text-gray-500 dark:text-gray-400">
          Click a move or use the controls to view explanations.
        </p>
      </div>
    );
  }

  const { explanation } = currentHalfMove;
  const moveNotation = getMoveNotation(currentHalfMove, currentMoveIndex);
  const moveGloss = getHalfMoveGloss(currentHalfMove);
  const moveAnnotation = getAnnotationForMove(annotations, currentMoveIndex);
  const contextLabel = `${moveNotation} (${moveGloss})`;

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <div className="border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-600 dark:bg-gray-700">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{moveNotation}</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-300">{moveGloss}</p>
          </div>
          <TextViewToggle
            textView={textView}
            onChange={handleTextViewChange}
            toggleActiveClasses={toggleActiveClasses}
          />
        </div>
      </div>

      <div className="space-y-4 p-4">
        {explanation.keyPrinciples.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {explanation.keyPrinciples.map((principle) => (
              <span
                key={principle}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-bold shadow-sm select-none ${chipClasses}`}
              >
                {principle}
              </span>
            ))}
          </div>
        )}

        {moveAnnotation ? (
          <AnnotatedText
            annotation={moveAnnotation}
            originalText={explanation.original}
            textStyle={textView}
            contextLabel={contextLabel}
          />
        ) : (
          <div className="prose prose-sm max-w-none text-gray-600 dark:text-gray-300">
            <p>{normalizeBookText(explanation.original)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function TextViewToggle({
  textView,
  onChange,
  toggleActiveClasses,
}: {
  textView: TextView;
  onChange: (nextView: TextView) => void;
  toggleActiveClasses: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 dark:text-gray-400">View:</span>
      <div
        className="flex rounded-lg border border-gray-200 bg-gray-100 p-1 dark:border-gray-700 dark:bg-gray-800"
        role="group"
      >
        <button
          type="button"
          onClick={() => onChange("modern")}
          aria-pressed={textView === "modern"}
          className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
            textView === "modern"
              ? toggleActiveClasses
              : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
          }`}
        >
          Modern
        </button>
        <button
          type="button"
          onClick={() => onChange("original")}
          aria-pressed={textView === "original"}
          className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
            textView === "original"
              ? toggleActiveClasses
              : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
          }`}
        >
          Original
        </button>
      </div>
    </div>
  );
}
