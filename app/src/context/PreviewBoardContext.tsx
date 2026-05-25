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
  // The full ordered list of preview groups for the currently-rendered
  // explanation panel. Registered by AnnotatedText so keyboard navigation
  // can walk across previews and across moves.
  previewSequence: PreviewGroup[];
  setPreviewSequence: (groups: PreviewGroup[]) => void;
  // Navigate across preview groups (not just stack items). Returns true if
  // navigation happened.
  goToNextPreviewGroup: () => boolean;
  goToPreviousPreviewGroup: () => boolean;
  hasNextPreviewGroup: boolean;
  hasPreviousPreviewGroup: boolean;
}

const PreviewBoardContext = createContext<PreviewBoardContextValue | null>(null);

export function PreviewBoardProvider({ children }: { children: ReactNode }) {
  const [previewGroups, setPreviewGroups] = useState<PreviewGroup[]>([]);
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [previewSequence, setPreviewSequenceState] = useState<PreviewGroup[]>([]);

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

  const setPreviewSequence = useCallback((groups: PreviewGroup[]) => {
    setPreviewSequenceState(groups);
  }, []);

  const activeGroupIndexInSequence = useMemo(() => {
    if (!activeGroup) return -1;
    return previewSequence.findIndex((group) => group.id === activeGroup.id);
  }, [activeGroup, previewSequence]);

  const hasNextPreviewGroup =
    previewSequence.length > 0 &&
    activeGroupIndexInSequence >= 0 &&
    activeGroupIndexInSequence < previewSequence.length - 1;
  const hasPreviousPreviewGroup =
    previewSequence.length > 0 &&
    activeGroupIndexInSequence > 0;

  const goToNextPreviewGroup = useCallback((): boolean => {
    if (previewSequence.length === 0) return false;
    const currentIndex = activeGroup
      ? previewSequence.findIndex((group) => group.id === activeGroup.id)
      : -1;
    const nextIndex = currentIndex + 1;
    if (nextIndex >= previewSequence.length) return false;
    setPreviewGroups([previewSequence[nextIndex]]);
    setActiveItemIndex(0);
    return true;
  }, [activeGroup, previewSequence]);

  const goToPreviousPreviewGroup = useCallback((): boolean => {
    if (previewSequence.length === 0) return false;
    const currentIndex = activeGroup
      ? previewSequence.findIndex((group) => group.id === activeGroup.id)
      : previewSequence.length;
    const prevIndex = currentIndex - 1;
    if (prevIndex < 0) return false;
    const prevGroup = previewSequence[prevIndex];
    setPreviewGroups([prevGroup]);
    // Land on the LAST item of the previous group so that further Left
    // presses continue walking the stack backwards.
    setActiveItemIndex(Math.max(0, prevGroup.payload.items.length - 1));
    return true;
  }, [activeGroup, previewSequence]);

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
      previewSequence,
      setPreviewSequence,
      goToNextPreviewGroup,
      goToPreviousPreviewGroup,
      hasNextPreviewGroup,
      hasPreviousPreviewGroup,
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
      previewSequence,
      setPreviewSequence,
      goToNextPreviewGroup,
      goToPreviousPreviewGroup,
      hasNextPreviewGroup,
      hasPreviousPreviewGroup,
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
