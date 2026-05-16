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
  activeGroup: PreviewGroup | null;
  activeItemIndex: number;
  activeItemCount: number;
  togglePreviewGroup: (group: PreviewGroup) => void;
  closePreviewGroup: (groupId: string) => void;
  clearPreviews: () => void;
  isPreviewGroupOpen: (groupId: string) => boolean;
  goToPreviousPreviewItem: () => void;
  goToNextPreviewItem: () => void;
  setActiveItemIndex: (index: number) => void;
  canGoToPreviousPreviewItem: boolean;
  canGoToNextPreviewItem: boolean;
}

const PreviewBoardContext = createContext<PreviewBoardContextValue | null>(null);

export function PreviewBoardProvider({ children }: { children: ReactNode }) {
  const [previewGroups, setPreviewGroups] = useState<PreviewGroup[]>([]);
  const [activeItemIndex, setActiveItemIndex] = useState(0);

  const togglePreviewGroup = useCallback((group: PreviewGroup) => {
    setPreviewGroups((currentGroups) => {
      const activeGroup = currentGroups[0];
      const alreadyOpen = activeGroup?.id === group.id;
      return alreadyOpen ? [] : [group];
    });
    setActiveItemIndex(0);
  }, []);

  const closePreviewGroup = useCallback((groupId: string) => {
    setPreviewGroups((currentGroups) =>
      currentGroups.filter((candidate) => candidate.id !== groupId)
    );
    setActiveItemIndex(0);
  }, []);

  const clearPreviews = useCallback(() => {
    setPreviewGroups([]);
    setActiveItemIndex(0);
  }, []);

  const isPreviewGroupOpen = useCallback(
    (groupId: string) => previewGroups.some((group) => group.id === groupId),
    [previewGroups]
  );

  const activeGroup = previewGroups[0] ?? null;
  const activeItemCount = activeGroup?.payload.items.length ?? 0;
  const boundedActiveItemIndex =
    activeItemCount === 0 ? 0 : Math.min(activeItemIndex, activeItemCount - 1);

  const goToPreviousPreviewItem = useCallback(() => {
    setActiveItemIndex((currentIndex) => Math.max(currentIndex - 1, 0));
  }, []);

  const goToNextPreviewItem = useCallback(() => {
    setActiveItemIndex((currentIndex) => {
      if (!activeGroup) {
        return 0;
      }

      return Math.min(currentIndex + 1, activeGroup.payload.items.length - 1);
    });
  }, [activeGroup]);

  const setActiveItemIndexClamped = useCallback(
    (index: number) => {
      if (!activeGroup) {
        setActiveItemIndex(0);
        return;
      }
      const max = activeGroup.payload.items.length - 1;
      setActiveItemIndex(Math.max(0, Math.min(index, max)));
    },
    [activeGroup]
  );

  const canGoToPreviousPreviewItem = boundedActiveItemIndex > 0;
  const canGoToNextPreviewItem =
    activeGroup !== null && boundedActiveItemIndex < activeItemCount - 1;

  const value = useMemo(
    () => ({
      previewGroups,
      activeGroup,
      activeItemIndex: boundedActiveItemIndex,
      activeItemCount,
      togglePreviewGroup,
      closePreviewGroup,
      clearPreviews,
      isPreviewGroupOpen,
      goToPreviousPreviewItem,
      goToNextPreviewItem,
      setActiveItemIndex: setActiveItemIndexClamped,
      canGoToPreviousPreviewItem,
      canGoToNextPreviewItem,
    }),
    [
      previewGroups,
      activeGroup,
      boundedActiveItemIndex,
      activeItemCount,
      togglePreviewGroup,
      closePreviewGroup,
      clearPreviews,
      isPreviewGroupOpen,
      goToPreviousPreviewItem,
      goToNextPreviewItem,
      setActiveItemIndexClamped,
      canGoToPreviousPreviewItem,
      canGoToNextPreviewItem,
    ]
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
