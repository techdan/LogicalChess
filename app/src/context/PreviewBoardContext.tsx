"use client";

import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode } from "react";

interface PreviewBoard {
  fen: string;
  highlights?: string[];
  arrows?: { from: string; to: string }[];
  caption: string;
}

interface PreviewBoardContextValue {
  previewBoard: PreviewBoard | null;
  showPreview: (board: PreviewBoard) => void;
  hidePreview: () => void;
}

const PreviewBoardContext = createContext<PreviewBoardContextValue | null>(null);

export function PreviewBoardProvider({ children }: { children: ReactNode }) {
  const [previewBoard, setPreviewBoard] = useState<PreviewBoard | null>(null);

  const showPreview = useCallback((board: PreviewBoard) => {
    setPreviewBoard(board);
  }, []);

  const hidePreview = useCallback(() => {
    setPreviewBoard(null);
  }, []);

  const value = useMemo(() => ({
    previewBoard,
    showPreview,
    hidePreview,
  }), [previewBoard, showPreview, hidePreview]);

  return (
    <PreviewBoardContext.Provider value={value}>
      {children}
    </PreviewBoardContext.Provider>
  );
}

export function usePreviewBoard() {
  const context = useContext(PreviewBoardContext);
  if (!context) {
    throw new Error("usePreviewBoard must be used within a PreviewBoardProvider");
  }
  return context;
}
