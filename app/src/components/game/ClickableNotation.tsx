"use client";

import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { useTheme } from "@/context/ThemeContext";
import { PreviewPayload } from "@/types/game";

interface ClickableNotationProps {
  children: React.ReactNode;
  previewId?: string;
  preview?: PreviewPayload;
  triggerText?: string;
  contextLabel?: string;
  fen?: string;
  highlights?: string[];
  arrows?: { from: string; to: string }[];
  caption: string;
}

export function ClickableNotation({
  children,
  previewId,
  preview,
  triggerText,
  contextLabel = "Linked preview",
  fen,
  highlights = [],
  arrows = [],
  caption,
}: ClickableNotationProps) {
  const { togglePreviewGroup, isPreviewGroupOpen } = usePreviewBoard();
  const { colorTheme } = useTheme();
  const resolvedPreviewId = previewId ?? caption;
  const resolvedPreview =
    preview ??
    (fen
      ? {
          mode: "single" as const,
          items: [
            {
              id: `${resolvedPreviewId}-item-0`,
              category: "san-reference",
              title: caption,
              description: triggerText ?? caption,
              fen,
              highlights,
              arrows,
            },
          ],
        }
      : null);

  const isActive = isPreviewGroupOpen(resolvedPreviewId);

  const themeClasses =
    colorTheme === "orange"
      ? isActive
        ? "text-orange-700 dark:text-orange-200 bg-orange-100 dark:bg-orange-900/50 decoration-orange-500 font-bold"
        : "text-orange-600 dark:text-orange-300 hover:text-orange-800 dark:hover:text-orange-100 hover:bg-orange-50 dark:hover:bg-orange-900/30 decoration-orange-300"
      : isActive
        ? "text-indigo-700 dark:text-indigo-200 bg-indigo-100 dark:bg-indigo-900/50 decoration-indigo-500 font-bold"
        : "text-indigo-600 dark:text-indigo-300 hover:text-indigo-800 dark:hover:text-indigo-100 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 decoration-indigo-300";

  const handleClick = () => {
    if (!resolvedPreview) {
      return;
    }

    togglePreviewGroup({
      id: resolvedPreviewId,
      contextLabel,
      triggerText: triggerText ?? caption,
      payload: resolvedPreview,
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline cursor-pointer text-left underline decoration-dotted underline-offset-4 transition-all rounded px-0.5 -mx-0.5 ${themeClasses}`}
    >
      {children}
    </button>
  );
}
