"use client";

import { useState, useEffect } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { AnnotatedText } from "./AnnotatedText";
import { HalfMoveAnnotation, GameAnnotations } from "@/types/game";

const STORAGE_KEY = "logicalchess-text-style";

/**
 * Get annotation for a specific move from an annotation file
 */
function getAnnotationForMove(
  annotations: GameAnnotations | null,
  moveIndex: number, // -1 = opening, 0+ = half-move index
  isOpening: boolean
): HalfMoveAnnotation | null {
  if (!annotations) return null;

  if (isOpening) {
    return annotations.opening ?? null;
  }

  // Convert half-move index to move number and color
  const moveNumber = Math.floor(moveIndex / 2) + 1;
  const isWhite = moveIndex % 2 === 0;

  const moveAnnotation = annotations.moves.find((m) => m.moveNumber === moveNumber);
  if (!moveAnnotation) return null;

  return isWhite ? (moveAnnotation.white ?? null) : (moveAnnotation.black ?? null);
}

type TextStyle = "original" | "claude" | "codex";

import { useTheme } from "@/context/ThemeContext";

export function ExplanationPanel() {
  const { state, dispatch, currentHalfMove, codexAnnotations, claudeAnnotations } = useGame();
  const { hidePreview } = usePreviewBoard();
  const { colorTheme } = useTheme();
  const { showFullExplanation, currentMoveIndex } = state;

  // ... existing hooks ...

  const chipClasses =
    colorTheme === "orange"
      ? "bg-gradient-to-b from-orange-50 to-orange-100 text-orange-900 border-orange-200 dark:from-orange-900 dark:to-orange-950 dark:text-orange-100 dark:border-orange-700"
      : "bg-gradient-to-b from-indigo-50 to-indigo-100 text-indigo-900 border-indigo-200 dark:from-indigo-900 dark:to-indigo-950 dark:text-indigo-100 dark:border-indigo-700";

  const toggleActiveClasses =
    colorTheme === "orange"
      ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-100 shadow-sm ring-1 ring-gray-200 dark:ring-gray-600"
      : "bg-white dark:bg-gray-700 text-indigo-600 dark:text-indigo-100 shadow-sm ring-1 ring-gray-200 dark:ring-gray-600";

  // ... inside render ...

  // Update Chips:
  // className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-bold border shadow-sm select-none hover:scale-105 transition-transform ${chipClasses}`}

  // Update Toggle:
  // className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${
  //   !showOriginalText
  //     ? toggleActiveClasses
  //     : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
  // }`}

  // Text style: "claude" (default), "codex", or "original"
  const [textStyle, setTextStyle] = useState<TextStyle>("claude");

  // Load preference from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as TextStyle | null;
    if (stored && (stored === "original" || stored === "claude" || stored === "codex")) {
      setTextStyle(stored);
    }
  }, []);

  // Clear preview when move changes
  useEffect(() => {
    hidePreview();
  }, [currentMoveIndex, hidePreview]);

  // Save preference to localStorage when changed
  const handleTextStyleChange = (style: TextStyle) => {
    setTextStyle(style);
    localStorage.setItem(STORAGE_KEY, style);
  };

  // Show opening text at starting position
  if (currentMoveIndex === -1) {
    const opening = state.game.opening;
    if (opening) {
      // Get annotation based on textStyle
      const openingAnnotation =
        textStyle === "codex"
          ? getAnnotationForMove(codexAnnotations, -1, true)
          : textStyle === "claude"
            ? getAnnotationForMove(claudeAnnotations, -1, true)
            : getAnnotationForMove(codexAnnotations, -1, true); // Use codex for original (same segments, show original text)

      return (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-lg">
              Introduction
            </h3>
          </div>
          <div className="p-4">
            {openingAnnotation ? (
              <AnnotatedText
                annotation={openingAnnotation}
                originalText={opening.original}
                textStyle={textStyle}
              />
            ) : (
              <div className="prose prose-sm max-w-none text-gray-600 dark:text-gray-300">
                <p>{opening.original}</p>
              </div>
            )}
          </div>
        </div>
      );
    }
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <p className="text-gray-500 dark:text-gray-400 text-center">
          Click a move or use the controls to view explanations
        </p>
      </div>
    );
  }

  if (!currentHalfMove) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <p className="text-gray-500 dark:text-gray-400 text-center">
          Click a move or use the controls to view explanations
        </p>
      </div>
    );
  }

  const { explanation, san } = currentHalfMove;

  // Calculate move number: each full move has 2 half-moves (white + black)
  const moveNumber = Math.floor(currentMoveIndex / 2) + 1;
  const isWhiteMove = currentMoveIndex % 2 === 0;
  const moveNotation = isWhiteMove ? `${moveNumber}. ${san}` : `${moveNumber}... ${san}`;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
        <h3 className="font-semibold text-gray-900 dark:text-gray-100 font-mono text-lg">
          {moveNotation}
        </h3>
      </div>

      <div className="p-4 space-y-4">
        {/* Key Principles */}
        {explanation.keyPrinciples.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {explanation.keyPrinciples.map((principle, index) => (
              <span
                key={index}
                className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-bold shadow-sm select-none hover:scale-105 transition-transform ${chipClasses}`}
              >
                {principle}
              </span>
            ))}
          </div>
        )}

        {/* Text Style Toggle (3-way) */}
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs text-gray-500 dark:text-gray-400">Text style:</span>
          <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-lg border border-gray-200 dark:border-gray-700" role="group">
            <button
              type="button"
              onClick={() => handleTextStyleChange("codex")}
              aria-pressed={textStyle === "codex"}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                textStyle === "codex"
                  ? toggleActiveClasses
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
              }`}
            >
              Codex
            </button>
            <button
              type="button"
              onClick={() => handleTextStyleChange("claude")}
              aria-pressed={textStyle === "claude"}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                textStyle === "claude"
                  ? toggleActiveClasses
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
              }`}
            >
              Claude
            </button>
            <button
              type="button"
              onClick={() => handleTextStyleChange("original")}
              aria-pressed={textStyle === "original"}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                textStyle === "original"
                  ? toggleActiveClasses
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
              }`}
            >
              Original
            </button>
          </div>
        </div>

        {/* Explanation Text (with annotations if available) */}
        {(() => {
          // Get annotation based on textStyle
          const moveAnnotation =
            textStyle === "codex"
              ? getAnnotationForMove(codexAnnotations, currentMoveIndex, false)
              : textStyle === "claude"
                ? getAnnotationForMove(claudeAnnotations, currentMoveIndex, false)
                : getAnnotationForMove(codexAnnotations, currentMoveIndex, false); // Use codex for original (same segments, show original text)

          if (moveAnnotation) {
            return (
              <AnnotatedText
                annotation={moveAnnotation}
                originalText={explanation.original}
                textStyle={textStyle}
              />
            );
          }
          return (
            <div
              className="prose prose-sm max-w-none text-gray-600 dark:text-gray-300"
              dangerouslySetInnerHTML={{
                __html: explanation.original,
              }}
            />
          );
        })()}
      </div>
    </div>
  );
}
