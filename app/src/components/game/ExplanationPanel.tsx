"use client";
import { MousePointer2 } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useGame } from "@/context/GameContext";
import { usePreviewBoard } from "@/context/PreviewBoardContext";
import { getAnnotationForMove } from "@/lib/annotations";
import { getHalfMoveGloss, getMoveNotation } from "@/lib/chessNotation";
import { normalizeBookText } from "@/lib/text";
import { AnnotatedText } from "./AnnotatedText";
const STORAGE_KEY = "logicalchess-text-view";
const STORAGE_EVENT = "logicalchess-text-view-change";
type TextView = "modern" | "original";
function readTextView(): TextView {
  try { return localStorage.getItem(STORAGE_KEY) === "original" ? "original" : "modern"; } catch { return "modern"; }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(STORAGE_EVENT, callback); };
}
export function ExplanationPanel() {
  const { state, currentHalfMove, annotations } = useGame();
  const { clearPreviews } = usePreviewBoard();
  const textView = useSyncExternalStore(subscribe, readTextView, (): TextView => "modern");
  const bodyRef = useRef<HTMLDivElement>(null);
  const index = state.currentMoveIndex;
  const previousIndex = useRef(index);
  const explanation = index < 0 ? state.game.opening : currentHalfMove?.explanation;
  const annotation = getAnnotationForMove(annotations, index);
  const title = currentHalfMove ? getMoveNotation(currentHalfMove, index) : "Before the first move";
  const gloss = currentHalfMove ? getHalfMoveGloss(currentHalfMove) : "A game worth understanding";
  useEffect(() => {
    clearPreviews();
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    if (previousIndex.current !== index && window.matchMedia("(max-width: 760px)").matches && window.scrollY > 100) {
      document.getElementById("book-reading")?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    previousIndex.current = index;
  }, [clearPreviews, index, textView]);
  const changeView = (view: TextView) => {
    try { localStorage.setItem(STORAGE_KEY, view); } catch { /* Reading works without persistent storage. */ }
    window.dispatchEvent(new Event(STORAGE_EVENT));
  };
  return <article className="lc-explanation-panel">
    <div className="lc-reading-toolbar">
      <span className="lc-eyebrow">{index < 0 ? "Introduction" : `${index % 2 === 0 ? "White" : "Black"}’s move`}</span>
      <div className="lc-text-toggle" role="group" aria-label="Text style">
        {(["modern", "original"] as const).map((view) => <button key={view} onClick={() => changeView(view)} aria-pressed={textView === view}>{view === "modern" ? "Modern" : "Original"}</button>)}
      </div>
    </div>
    <div className="lc-reading-body" ref={bodyRef}>
      <div className="lc-move-heading"><h3>{title}</h3><p>{gloss}</p></div>
      <p className="lc-annotation-hint"><MousePointer2 size={13} aria-hidden="true" />Underlined passages open a diagram.</p>
      <div className="lc-book-prose">
        {annotation ? <AnnotatedText key={`${index}-${textView}`} annotation={annotation} originalText={explanation?.original} originalParagraphs={explanation?.source?.paragraphs} textStyle={textView} contextLabel={currentHalfMove ? `${title} (${gloss})` : "Introduction"} />
          : explanation ? (explanation.source?.paragraphs ?? [explanation.original]).map((paragraph, i) => <p key={i}>{normalizeBookText(paragraph)}</p>)
            : <p>Begin the game to explore the first move and its explanation.</p>}
      </div>
      {explanation?.keyPrinciples && explanation.keyPrinciples.length > 0 ? <div className="lc-principles"><span className="lc-eyebrow">Remember</span>{explanation.keyPrinciples.map((principle) => <p key={principle}>{principle}</p>)}</div> : null}
      <div className="lc-reading-end" aria-hidden="true">◆</div>
    </div>
  </article>;
}
