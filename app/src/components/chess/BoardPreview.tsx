"use client";

import { Chessboard } from "react-chessboard";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { PreviewItem } from "@/types/game";
import { useTheme } from "@/context/ThemeContext";
import { useSwipe } from "@/hooks/useSwipe";

function PreviewBoard({
  item,
  highlightColor,
  arrowColor,
  colorTheme,
}: {
  item: PreviewItem;
  highlightColor: string;
  arrowColor: string;
  colorTheme: "orange" | "indigo";
}) {
  const squareStyles: Record<string, React.CSSProperties> = {};
  const highlightedSquares = new Set(item.highlights || []);
  for (const arrow of item.arrows || []) {
    highlightedSquares.add(arrow.from);
    highlightedSquares.add(arrow.to);
  }

  for (const square of highlightedSquares) {
    squareStyles[square] = {
      backgroundColor: highlightColor,
    };
  }

  const arrows = (item.arrows || []).map((arrow) => ({
    startSquare: arrow.from,
    endSquare: arrow.to,
    color: arrowColor,
  }));

  return (
    <Chessboard
      options={{
        position: item.fen,
        allowDragging: false,
        arrows,
        squareStyles,
        boardOrientation: "white",
        darkSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#64748b" },
        lightSquareStyle: colorTheme === "orange" ? undefined : { backgroundColor: "#e2e8f0" },
        animationDurationInMs: 200,
      }}
    />
  );
}

export function BoardPreview() {
  const {
    activeGroup,
    activeItemCount,
    activeItemIndex,
    canGoToNextPreviewItem,
    canGoToPreviousPreviewItem,
    goToNextPreviewItem,
    goToPreviousPreviewItem,
    setActiveItemIndex,
  } = usePreviewBoard();
  const { colorTheme } = useTheme();

  const highlightColor =
    colorTheme === "orange" ? "rgba(255, 170, 0, 0.5)" : "rgba(99, 102, 241, 0.5)";

  const arrowColor =
    colorTheme === "orange" ? "rgba(255, 170, 0, 0.8)" : "rgba(99, 102, 241, 0.8)";

  const swipeRef = useSwipe<HTMLDivElement>({
    onSwipeLeft: () => {
      if (canGoToNextPreviewItem) goToNextPreviewItem();
    },
    onSwipeRight: () => {
      if (canGoToPreviousPreviewItem) goToPreviousPreviewItem();
    },
    enabled: activeItemCount > 1,
  });

  if (!activeGroup) {
    return (
      <div className="lc-preview-empty flex aspect-square w-full max-w-[450px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/40 px-6 text-center md:max-w-full lg:max-w-[450px] dark:border-slate-700 dark:bg-slate-900/30">
        <p className="max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Linked boards open here. Tap a highlighted note in the explanation to compare a position with the main board.
        </p>
      </div>
    );
  }

  const activeItem = activeGroup.payload.items[activeItemIndex];
  const isStacked = activeItemCount > 1;

  const dotActiveClass =
    colorTheme === "orange"
      ? "bg-orange-500 dark:bg-orange-300"
      : "bg-indigo-500 dark:bg-indigo-300";
  const chipClass =
    colorTheme === "orange"
      ? "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-100"
      : "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-100";

  return (
    <div className="lc-preview-wrap w-full max-w-[450px] md:max-w-full lg:max-w-[450px]">
      <article
        ref={swipeRef}
        className="relative w-full touch-pan-y select-none overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800 dark:ring-white/10"
      >
        <div className="flex h-9 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 lg:h-10 dark:border-slate-700 dark:bg-slate-700">
          <h4 className="min-w-0 truncate text-sm font-semibold text-slate-900 lg:text-base dark:text-slate-100">
            {activeItem.title}
          </h4>
          {isStacked ? (
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold lg:text-[11px] ${chipClass}`}>
              {activeItemIndex + 1}/{activeItemCount}
            </span>
          ) : null}
        </div>

        <div className="aspect-square w-full">
          <PreviewBoard
            key={activeItem.id}
            item={activeItem}
            highlightColor={highlightColor}
            arrowColor={arrowColor}
            colorTheme={colorTheme}
          />
        </div>
      </article>

      <div className="mt-3 min-h-[2.75rem] px-1">
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {activeItem.description}
        </p>
      </div>

      {isStacked ? (
        <div className="mt-1 flex items-center justify-center gap-1.5">
          {activeGroup.payload.items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Show preview ${index + 1} of ${activeItemCount}`}
              onClick={() => setActiveItemIndex(index)}
              className={`h-2 rounded-full transition-all ${
                index === activeItemIndex
                  ? `w-5 cursor-pointer ${dotActiveClass}`
                  : "w-2 cursor-pointer bg-slate-300 hover:bg-slate-400 dark:bg-slate-600 dark:hover:bg-slate-500"
              }`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
