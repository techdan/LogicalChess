"use client";
import { Layers } from "lucide-react";
import { usePreviewBoard, type PreviewGroup } from "@/context/PreviewBoardContext";

export function ClickableNotation({ children, group }: { children: React.ReactNode; group: PreviewGroup }) {
  const { togglePreviewGroup, isPreviewGroupOpen } = usePreviewBoard();
  const isActive = isPreviewGroupOpen(group.id);
  const itemCount = group.payload.items.length;
  // Native buttons establish an atomic inline box: a long sentence moves to
  // its own line. An inline ARIA button keeps the book's natural line wrapping.
  return <span role="button" tabIndex={0} onClick={() => togglePreviewGroup(group)}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        togglePreviewGroup(group);
      }
    }} aria-pressed={isActive} aria-controls="linked-board-preview"
    title={itemCount > 1 ? `Explore ${itemCount} linked diagrams` : "Explore this idea on the board"} className="lc-passage cursor-pointer">
    {children}{itemCount > 1 ? <Layers aria-hidden="true" className="lc-stack-icon" /> : null}
  </span>;
}
