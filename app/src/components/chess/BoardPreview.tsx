"use client";

import { Chessboard } from "react-chessboard";
import { X } from "lucide-react";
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
  for (const square of item.highlights || []) {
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
    <article className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-700 dark:bg-slate-900/60">
      <div className="mb-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {item.title}
        </h4>
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {item.description}
        </p>
      </div>

      <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-lg shadow-sm ring-1 ring-black/5 dark:ring-white/10">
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
  const { previewGroups, closePreviewGroup } = usePreviewBoard();
  const { colorTheme } = useTheme();

  const highlightColor =
    colorTheme === "orange" ? "rgba(255, 170, 0, 0.5)" : "rgba(99, 102, 241, 0.5)";

  const arrowColor =
    colorTheme === "orange" ? "rgba(255, 170, 0, 0.8)" : "rgba(99, 102, 241, 0.8)";

  const accentClasses =
    colorTheme === "orange"
      ? "bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-100"
      : "bg-indigo-100 text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-100";

  return (
    <section className="mt-4 w-full max-w-[500px] rounded-xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10 ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Preview Area</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Click linked sentences to open one or more board previews without moving the text.
          </p>
        </div>
        {previewGroups.length > 0 && (
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${accentClasses}`}>
            {previewGroups.length} open
          </span>
        )}
      </div>

      {previewGroups.length === 0 ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <p className="max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            The board previews stay here as a stack. Open the sentences you want to compare, and close only
            the ones you no longer need.
          </p>
        </div>
      ) : (
        <div className="max-h-[720px] space-y-4 overflow-y-auto pr-1">
          {previewGroups.map((group) => (
            <section
              key={group.id}
              className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800/80"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                    {group.contextLabel}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    &ldquo;{group.triggerText}&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => closePreviewGroup(group.id)}
                  className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-300 cursor-pointer"
                  aria-label="Close preview group"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 p-3">
                {group.payload.items.map((item) => (
                  <PreviewCard
                    key={item.id}
                    item={item}
                    highlightColor={highlightColor}
                    arrowColor={arrowColor}
                    colorTheme={colorTheme}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
