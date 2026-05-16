"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CompactBoardControls } from "@/components/chess/BoardControls";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { useTheme } from "@/context/ThemeContext";
import { getAnnotationForMove } from "@/lib/annotations";
import { getHalfMoveGloss, getMoveNotation } from "@/lib/chessNotation";
import { normalizeBookText } from "@/lib/text";
import { AnnotatedText } from "./AnnotatedText";

const STORAGE_KEY = "logicalchess-text-view";
const VIEWPORT_BOTTOM_MARGIN = 44;

type TextView = "modern" | "original";

export function ExplanationPanel() {
  const { state, currentHalfMove, annotations } = useGame();
  const {
    activeGroup,
    activeItemCount,
    activeItemIndex,
    canGoToNextPreviewItem,
    canGoToPreviousPreviewItem,
    clearPreviews,
    goToNextPreviewItem,
    goToPreviousPreviewItem,
  } = usePreviewBoard();
  const { colorTheme } = useTheme();
  const { currentMoveIndex } = state;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [textView, setTextView] = useState<TextView>(() => {
    if (typeof window === "undefined") {
      return "modern";
    }

    const stored = localStorage.getItem(STORAGE_KEY) as TextView | null;
    return stored === "original" ? "original" : "modern";
  });
  const [panelMaxHeight, setPanelMaxHeight] = useState<number | null>(null);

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

  useLayoutEffect(() => {
    const updateHeight = () => {
      if (!panelRef.current) {
        return;
      }

      const panelTop = panelRef.current.getBoundingClientRect().top;
      const viewportAvailable = window.innerHeight - panelTop - VIEWPORT_BOTTOM_MARGIN;
      setPanelMaxHeight(Math.max(0, Math.floor(viewportAvailable)));
    };

    updateHeight();

    window.addEventListener("resize", updateHeight);
    return () => {
      window.removeEventListener("resize", updateHeight);
    };
  }, [currentMoveIndex, textView]);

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
      <div
        ref={panelRef}
        className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800"
        style={panelMaxHeight ? { maxHeight: `${panelMaxHeight}px` } : undefined}
      >
        <PanelHeader
          title="Introduction"
          subtitle="Starting position and opening notes"
          textView={textView}
          onTextViewChange={handleTextViewChange}
          toggleActiveClasses={toggleActiveClasses}
          previewLabel={getPreviewLabel(activeGroup !== null, activeItemCount, activeItemIndex)}
          canGoToPreviousPreviewItem={canGoToPreviousPreviewItem}
          canGoToNextPreviewItem={canGoToNextPreviewItem}
          onPreviousPreview={goToPreviousPreviewItem}
          onNextPreview={goToNextPreviewItem}
          hasPreviewStack={activeGroup !== null && activeItemCount > 1}
        />

        <div className="min-h-0 overflow-y-auto p-4">
          {openingAnnotation ? (
            <AnnotatedText
              annotation={openingAnnotation}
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
    <div
      ref={panelRef}
      className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800"
      style={panelMaxHeight ? { maxHeight: `${panelMaxHeight}px` } : undefined}
    >
      <PanelHeader
        title={moveNotation}
        subtitle={moveGloss}
        textView={textView}
        onTextViewChange={handleTextViewChange}
        toggleActiveClasses={toggleActiveClasses}
        previewLabel={getPreviewLabel(activeGroup !== null, activeItemCount, activeItemIndex)}
        canGoToPreviousPreviewItem={canGoToPreviousPreviewItem}
        canGoToNextPreviewItem={canGoToNextPreviewItem}
        onPreviousPreview={goToPreviousPreviewItem}
        onNextPreview={goToNextPreviewItem}
        hasPreviewStack={activeGroup !== null && activeItemCount > 1}
      />

      <div className="min-h-0 space-y-4 overflow-y-auto p-4">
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

function getPreviewLabel(hasActivePreview: boolean, activeItemCount: number, activeItemIndex: number) {
  if (!hasActivePreview) {
    return "None";
  }

  if (activeItemCount <= 1) {
    return "Single";
  }

  return `${activeItemIndex + 1} of ${activeItemCount}`;
}

function PanelHeader({
  title,
  subtitle,
  textView,
  onTextViewChange,
  toggleActiveClasses,
  previewLabel,
  canGoToPreviousPreviewItem,
  canGoToNextPreviewItem,
  onPreviousPreview,
  onNextPreview,
  hasPreviewStack,
}: {
  title: string;
  subtitle: string;
  textView: TextView;
  onTextViewChange: (nextView: TextView) => void;
  toggleActiveClasses: string;
  previewLabel: string;
  canGoToPreviousPreviewItem: boolean;
  canGoToNextPreviewItem: boolean;
  onPreviousPreview: () => void;
  onNextPreview: () => void;
  hasPreviewStack: boolean;
}) {
  return (
    <div className="border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-600 dark:bg-gray-700">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-300">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 md:min-w-[27rem]">
          <ControlBlock label="Move">
            <CompactBoardControls />
          </ControlBlock>

          <ControlBlock label="Preview" value={previewLabel} subdued={!hasPreviewStack}>
            <InlineNavButton
              ariaLabel="Previous preview"
              onClick={onPreviousPreview}
              disabled={!hasPreviewStack || !canGoToPreviousPreviewItem}
            >
              <ChevronLeft className="h-4 w-4" />
            </InlineNavButton>
            <InlineNavButton
              ariaLabel="Next preview"
              onClick={onNextPreview}
              disabled={!hasPreviewStack || !canGoToNextPreviewItem}
            >
              <ChevronRight className="h-4 w-4" />
            </InlineNavButton>
          </ControlBlock>

          <TextViewToggle
            textView={textView}
            onChange={onTextViewChange}
            toggleActiveClasses={toggleActiveClasses}
          />
        </div>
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
    <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white/80 px-2 py-1.5 dark:border-gray-600 dark:bg-gray-800/80">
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

function ControlBlock({
  label,
  value,
  subdued = false,
  children,
}: {
  label: string;
  value?: string;
  subdued?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`flex min-w-[8.75rem] items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white/80 px-2.5 py-1.5 dark:border-gray-600 dark:bg-gray-800/80 ${
        subdued ? "text-gray-400 dark:text-gray-500" : ""
      }`}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500 dark:text-gray-400">
          {label}
        </p>
        {value ? (
          <p className="truncate text-xs font-semibold text-gray-700 dark:text-gray-200">{value}</p>
        ) : null}
      </div>
      <div className="flex items-center gap-1">{children}</div>
    </div>
  );
}

function InlineNavButton({
  children,
  onClick,
  disabled,
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className="cursor-pointer rounded-full border border-gray-200 bg-gray-100 p-1.5 text-gray-600 transition-colors hover:bg-gray-200 disabled:pointer-events-none disabled:opacity-40 dark:border-gray-700 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
    >
      {children}
    </button>
  );
}
