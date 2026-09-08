"use client";
import { ArrowLeft, ArrowRight, ChevronDown, List } from "lucide-react";
import { ChessBoard } from "@/components/chess/ChessBoard";
import { BoardPreview } from "@/components/chess/BoardPreview";
import { ExplanationPanel } from "@/components/game/ExplanationPanel";
import { UrlSync } from "@/components/game/UrlSync";
import { TapZones } from "./TapZones";
import { useGameNavigation } from "@/hooks/useGameNavigation";
import { useKeyboardNavigation } from "@/hooks/useKeyboardNavigation";
import { useGame } from "@/context/GameContext";
import { getHalfMoveGloss, getMoveNotation } from "@/lib/chessNotation";

export function GameViewer() {
  useKeyboardNavigation();
  const { state, dispatch, totalHalfMoves, currentHalfMove } = useGame();
  const { goNext, goPrevious, canGoNext, canGoPrevious, nextLabel, previousLabel, readingStatus } = useGameNavigation();
  const { metadata } = state.game;
  const moveLabel = currentHalfMove ? getMoveNotation(currentHalfMove, state.currentMoveIndex) : "Introduction";
  const halfMoves = state.game.moves.flatMap((move) => [move.white, move.black].filter((item) => item !== null));
  return <>
    <UrlSync />
    <section className="lc-chapter" aria-label="Current game">
      <div className="lc-chapter-number" aria-hidden="true">{String(metadata.gameNumber).padStart(2, "0")}</div>
      <div className="lc-chapter-copy">
        <p className="lc-eyebrow">{metadata.section} <span> / </span> Game {metadata.gameNumber}</p>
        <h2>{metadata.white} <span>vs.</span> {metadata.black}</h2>
        <p className="lc-chapter-meta">{metadata.location}, {metadata.year}<span>·</span>{metadata.opening}</p>
      </div>
      <div className="lc-chapter-note">Every move has a reason.<br /><span>Take your time. Explore the ideas.</span></div>
    </section>
    <div className="lc-game-viewer">
      <TapZones />
      <aside className="lc-main-board" aria-label="Game position">
        <div className="lc-section-label"><span className="lc-eyebrow">The game</span><span className="lc-live-dot">Played position</span></div>
        <ChessBoard />
        <div className="lc-board-players"><span><i className="lc-piece-dot white" />{metadata.white}</span><span><i className="lc-piece-dot black" />{metadata.black}</span></div>
        <p className="lc-board-note">Follow the game here. Explore a linked idea in its own diagram.</p>
      </aside>
      <section className="lc-narrative" id="book-reading" tabIndex={-1} aria-label="Book text"><ExplanationPanel /></section>
      <aside className="lc-preview-board" aria-label="Linked idea"><BoardPreview /></aside>
    </div>
    <nav className="lc-reader-navigation" aria-label="Game navigation">
      <div className="lc-progress" role="progressbar" aria-label="Game progress" aria-valuenow={state.currentMoveIndex + 1} aria-valuemin={0} aria-valuemax={totalHalfMoves}><span style={{ width: `${(state.currentMoveIndex + 1) / totalHalfMoves * 100}%` }} /></div>
      <button className="lc-button lc-previous" aria-label={previousLabel} title="Previous reading step (←)" disabled={!canGoPrevious} onClick={goPrevious}><ArrowLeft size={17} aria-hidden="true" /><span>{previousLabel}</span></button>
      <div className="lc-navigation-center">
      <label className="lc-move-picker"><List size={17} aria-hidden="true" /><span className="lc-picker-copy" aria-hidden="true"><span className="lc-picker-label">Jump to move</span><span>{moveLabel}<span className="lc-picker-gloss">{currentHalfMove ? ` · ${getHalfMoveGloss(currentHalfMove)}` : ""}</span></span></span><ChevronDown size={16} aria-hidden="true" /><select aria-label="Jump to a move" value={state.currentMoveIndex} onChange={(event) => dispatch({ type: "GO_TO_MOVE", index: Number(event.target.value) })}>
        <option value={-1}>Introduction</option>
        {halfMoves.map((move, index) => <option key={index} value={index}>{getMoveNotation(move, index)} · {getHalfMoveGloss(move)}</option>)}
      </select></label>
      <p className="lc-reading-status" aria-live="polite">{readingStatus}</p>
      <p className="lc-keyboard-hint">← → Read through <span>·</span> Shift + ← → Skip moves</p>
      </div>
      <button className="lc-button lc-button-primary" title="Next reading step (→)" disabled={!canGoNext} onClick={goNext}><span>{nextLabel}</span><ArrowRight size={17} aria-hidden="true" /></button>
    </nav>
  </>;
}
