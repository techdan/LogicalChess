"use client";
import { ArrowUpRight, ChevronLeft, ChevronRight, MousePointer2, X } from "lucide-react";
import { Chessboard } from "react-chessboard";
import { useLayoutEffect, useRef } from "react";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { PreviewItem } from "@/types/game";
import { useSwipe } from "@/hooks/useSwipe";

function PreviewBoard({ item }: { item: PreviewItem }) {
  const squareStyles: Record<string, React.CSSProperties> = {};
  const squares = new Set(item.highlights || []);
  for (const arrow of item.arrows || []) { squares.add(arrow.from); squares.add(arrow.to); }
  for (const square of squares) squareStyles[square] = { backgroundColor: "rgba(206, 168, 75, .65)" };
  // Distinct IDs keep the library's square queries away from the hidden game board.
  return <Chessboard key={`${item.id}-${item.fen}`} options={{ id: "linked-passage-board", position: item.fen, allowDragging: false, allowDrawingArrows: false,
    arrows: (item.arrows || []).map((arrow) => ({ startSquare: arrow.from, endSquare: arrow.to, color: "rgba(173, 107, 40, .88)" })),
    squareStyles, boardOrientation: "white", darkSquareStyle: { backgroundColor: "#708878" }, lightSquareStyle: { backgroundColor: "#ece9da" }, animationDurationInMs: 0 }} />;
}

export function BoardPreview() {
  const { activeGroup, activeItemCount, activeItemIndex, canGoToNextPreviewItem, canGoToPreviousPreviewItem,
    goToNextPreviewItem, goToPreviousPreviewItem, setActiveItemIndex, clearPreviews } = usePreviewBoard();
  const panelRef = useRef<HTMLDivElement>(null);
  const activeGroupId = activeGroup?.id;
  useLayoutEffect(() => {
    if (!activeGroupId) return;
    if (panelRef.current) {
      panelRef.current.scrollTop = 0;
      if (panelRef.current.parentElement) panelRef.current.parentElement.scrollTop = 0;
    }
    // Wait for the companion panel and its reading clearance to exist before
    // positioning the selected passage above it on a small screen.
    const isPhone = window.matchMedia("(max-width: 760px)").matches;
    document.querySelector<HTMLElement>('.lc-passage[aria-pressed="true"]')?.scrollIntoView({ block: isPhone ? "start" : "nearest", behavior: "instant" });
  }, [activeGroupId]);
  const swipeRef = useSwipe<HTMLDivElement>({
    onSwipeLeft: () => { if (canGoToNextPreviewItem) goToNextPreviewItem(); },
    onSwipeRight: () => { if (canGoToPreviousPreviewItem) goToPreviousPreviewItem(); },
    enabled: activeItemCount > 1,
  });
  const close = () => {
    // Return keyboard focus to the exact passage that opened this diagram.
    document.querySelector<HTMLElement>('.lc-passage[aria-pressed="true"]')?.focus({ preventScroll: true });
    clearPreviews();
  };
  const item = activeGroup?.payload.items[activeItemIndex];
  return <div ref={panelRef} id="linked-board-preview" className={`lc-preview-wrap ${item ? "lc-preview-open" : "lc-preview-empty"}`}>
    <div className="lc-section-label"><span className="lc-eyebrow">On the board</span>{item ? <button className="lc-icon-button" aria-label="Close diagram" onClick={close}><X size={16} aria-hidden="true" /></button> : <ArrowUpRight size={16} aria-hidden="true" />}</div>
    {item && activeGroup ? <div className="lc-preview-content" ref={swipeRef}>
      <div className="lc-preview-heading" aria-live="polite"><span className="lc-preview-kicker">Exploring a passage</span><h4>{item.title}</h4></div>
      <div className="lc-preview-surface" role="img" aria-label={`Diagram: ${item.title}. ${item.description}`}><PreviewBoard item={item} /></div>
      {activeItemCount > 1 ? <div className="lc-preview-pagination">
        <button className="lc-icon-button" aria-label="Previous diagram" disabled={!canGoToPreviousPreviewItem} onClick={goToPreviousPreviewItem}><ChevronLeft size={18} aria-hidden="true" /></button>
        <label><span className="sr-only">Choose a diagram</span><select aria-label="Choose a diagram" value={activeItemIndex} onChange={(event) => setActiveItemIndex(Number(event.target.value))}>{activeGroup.payload.items.map((entry, index) => <option key={entry.id} value={index}>{index + 1} / {activeItemCount} · {entry.title}</option>)}</select></label>
        <button className="lc-icon-button" aria-label="Next diagram" disabled={!canGoToNextPreviewItem} onClick={goToNextPreviewItem}><ChevronRight size={18} aria-hidden="true" /></button>
      </div> : null}
      <p className="lc-preview-description">{item.description}</p>
      <details className="lc-preview-source"><summary>From the passage</summary><blockquote>{activeGroup.triggerText.replace(/\*([^*]+)\*/g, "$1")}</blockquote></details>
    </div> : <div className="lc-preview-invitation"><div className="lc-diagram-symbol" aria-hidden="true"><MousePointer2 size={24} strokeWidth={1.2} /></div><h4>See the idea.</h4><p>Select an underlined passage to explore its pieces, plans, or alternative moves.</p><span>Your place in the game stays here.</span></div>}
  </div>;
}
