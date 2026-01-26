"use client";

import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { useTheme } from "@/context/ThemeContext";

interface ClickableNotationProps {
  children: React.ReactNode;
  fen: string;
  highlights?: string[];
  arrows?: { from: string; to: string }[];
  caption: string;
}

export function ClickableNotation({
  children,
  fen,
  highlights = [],
  arrows = [],
  caption,
}: ClickableNotationProps) {
  const { showPreview, hidePreview, previewBoard } = usePreviewBoard();
  const { colorTheme } = useTheme();

  const isActive = previewBoard?.caption === caption;

  const themeClasses =
    colorTheme === "orange"
      ? isActive
        ? "text-orange-700 dark:text-orange-200 bg-orange-100 dark:bg-orange-900/50 decoration-orange-500 font-bold"
        : "text-orange-600 dark:text-orange-300 hover:text-orange-800 dark:hover:text-orange-100 hover:bg-orange-50 dark:hover:bg-orange-900/30 decoration-orange-300"
      : isActive
        ? "text-indigo-700 dark:text-indigo-200 bg-indigo-100 dark:bg-indigo-900/50 decoration-indigo-500 font-bold"
        : "text-indigo-600 dark:text-indigo-300 hover:text-indigo-800 dark:hover:text-indigo-100 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 decoration-indigo-300";

  const handleClick = () => {
    if (isActive) {
      hidePreview();
    } else {
      showPreview({ fen, highlights, arrows, caption });
    }
  };

  return (
    <span
      onClick={handleClick}
      className={`cursor-pointer underline decoration-dotted underline-offset-4 transition-all rounded px-0.5 -mx-0.5 ${themeClasses}`}
    >
      {children}
    </span>
  );
}
