"use client";

import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode } from "react";
import { PreviewPayload } from "@/types/game";

export interface PreviewGroup {
  id: string;
  contextLabel: string;
  triggerText: string;
  payload: PreviewPayload;
}

interface PreviewBoardContextValue {
  previewGroups: PreviewGroup[];
  togglePreviewGroup: (group: PreviewGroup) => void;
  closePreviewGroup: (groupId: string) => void;
  clearPreviews: () => void;
  isPreviewGroupOpen: (groupId: string) => boolean;
}

const PreviewBoardContext = createContext<PreviewBoardContextValue | null>(null);

export function PreviewBoardProvider({ children }: { children: ReactNode }) {
  const [previewGroups, setPreviewGroups] = useState<PreviewGroup[]>([]);

  const togglePreviewGroup = useCallback((group: PreviewGroup) => {
    setPreviewGroups((currentGroups) => {
      const alreadyOpen = currentGroups.some((candidate) => candidate.id === group.id);
      if (alreadyOpen) {
        return currentGroups.filter((candidate) => candidate.id !== group.id);
      }

      return [...currentGroups, group];
    });
  }, []);

  const closePreviewGroup = useCallback((groupId: string) => {
    setPreviewGroups((currentGroups) =>
      currentGroups.filter((candidate) => candidate.id !== groupId)
    );
  }, []);

  const clearPreviews = useCallback(() => {
    setPreviewGroups([]);
  }, []);

  const isPreviewGroupOpen = useCallback(
    (groupId: string) => previewGroups.some((group) => group.id === groupId),
    [previewGroups]
  );

  const value = useMemo(
    () => ({
      previewGroups,
      togglePreviewGroup,
      closePreviewGroup,
      clearPreviews,
      isPreviewGroupOpen,
    }),
    [previewGroups, togglePreviewGroup, closePreviewGroup, clearPreviews, isPreviewGroupOpen]
  );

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
