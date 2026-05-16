"use client";

import { Chessboard } from "react-chessboard";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { PreviewItem } from "@/types/game";
import { useTheme } from "@/context/ThemeContext";

function PreviewCard({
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
    <article className="min-h-[520px] rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-700 dark:bg-slate-900/60">
      <div className="mb-2.5 min-h-[4.75rem]">
        <h4 className="overflow-hidden text-sm font-semibold text-slate-900 dark:text-slate-100 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:1]">
          {item.title}
        </h4>
        <p className="mt-1 overflow-hidden text-sm leading-relaxed text-slate-600 dark:text-slate-300 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">
          {item.description}
        </p>
      </div>

      <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-lg shadow-sm ring-1 ring-black/5 dark:ring-white/10">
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
      </div>
    </article>
  );
}

export function BoardPreview() {
  const { activeGroup, activeItemIndex } = usePreviewBoard();
  const { colorTheme } = useTheme();

  const highlightColor =
    colorTheme === "orange" ? "rgba(255, 170, 0, 0.5)" : "rgba(99, 102, 241, 0.5)";

  const arrowColor =
    colorTheme === "orange" ? "rgba(255, 170, 0, 0.8)" : "rgba(99, 102, 241, 0.8)";

  if (!activeGroup) {
    return (
      <div className="flex min-h-[520px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/40 px-6 text-center dark:border-slate-700 dark:bg-slate-900/30">
        <p className="max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Linked boards open here. The newest thing you click replaces the current preview so you can compare it with the game position immediately.
        </p>
      </div>
    );
  }

  const activeItem = activeGroup.payload.items[activeItemIndex];

  return (
    <div className="space-y-3">
      <PreviewCard
        key={activeItem.id}
        item={activeItem}
        highlightColor={highlightColor}
        arrowColor={arrowColor}
        colorTheme={colorTheme}
      />
    </div>
  );
}
