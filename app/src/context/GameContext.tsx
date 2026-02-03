"use client";

import React, {
  createContext,
  useContext,
  useReducer,
  ReactNode,
  useMemo,
} from "react";
import { Chess } from "chess.js";
import { Game, HalfMove, GameAnnotations } from "@/types/game";

interface GameState {
  game: Game;
  codexAnnotations: GameAnnotations | null;
  claudeAnnotations: GameAnnotations | null;
  currentMoveIndex: number; // -1 = starting position, 0 = after 1.white, 1 = after 1...black, etc.
  isPlaying: boolean;
  showFullExplanation: boolean;
}

type GameAction =
  | { type: "GO_TO_MOVE"; index: number }
  | { type: "NEXT_MOVE" }
  | { type: "PREV_MOVE" }
  | { type: "FIRST_MOVE" }
  | { type: "LAST_MOVE" }
  | { type: "TOGGLE_PLAY" }
  | { type: "STOP_PLAY" }
  | { type: "TOGGLE_EXPLANATION" };

interface GameContextValue {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
  currentFen: string;
  currentHalfMove: HalfMove | null;
  totalHalfMoves: number;
  lastMove: { from: string; to: string } | null;
  codexAnnotations: GameAnnotations | null;
  claudeAnnotations: GameAnnotations | null;
}

const GameContext = createContext<GameContextValue | null>(null);

function getTotalHalfMoves(game: Game): number {
  let count = 0;
  for (const move of game.moves) {
    if (move.white) count++;
    if (move.black) count++;
  }
  return count;
}

function getHalfMoveAtIndex(game: Game, index: number): HalfMove | null {
  if (index < 0) return null;

  let currentIndex = 0;
  for (const move of game.moves) {
    if (move.white) {
      if (currentIndex === index) return move.white;
      currentIndex++;
    }
    if (move.black) {
      if (currentIndex === index) return move.black;
      currentIndex++;
    }
  }
  return null;
}

function getFenAtIndex(game: Game, index: number): string {
  if (index < 0) {
    return "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  }

  const halfMove = getHalfMoveAtIndex(game, index);
  return halfMove?.fenAfter ?? "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
}

function gameReducer(state: GameState, action: GameAction): GameState {
  const totalHalfMoves = getTotalHalfMoves(state.game);

  switch (action.type) {
    case "GO_TO_MOVE":
      return {
        ...state,
        currentMoveIndex: Math.max(-1, Math.min(action.index, totalHalfMoves - 1)),
        isPlaying: false,
      };

    case "NEXT_MOVE":
      if (state.currentMoveIndex >= totalHalfMoves - 1) {
        return { ...state, isPlaying: false };
      }
      return {
        ...state,
        currentMoveIndex: state.currentMoveIndex + 1,
      };

    case "PREV_MOVE":
      return {
        ...state,
        currentMoveIndex: Math.max(-1, state.currentMoveIndex - 1),
        isPlaying: false,
      };

    case "FIRST_MOVE":
      return {
        ...state,
        currentMoveIndex: -1,
        isPlaying: false,
      };

    case "LAST_MOVE":
      return {
        ...state,
        currentMoveIndex: totalHalfMoves - 1,
        isPlaying: false,
      };

    case "TOGGLE_PLAY":
      return {
        ...state,
        isPlaying: !state.isPlaying,
      };

    case "STOP_PLAY":
      return {
        ...state,
        isPlaying: false,
      };

    case "TOGGLE_EXPLANATION":
      return {
        ...state,
        showFullExplanation: !state.showFullExplanation,
      };

    default:
      return state;
  }
}

export function GameProvider({
  children,
  game,
  codexAnnotations = null,
  claudeAnnotations = null,
  initialMoveIndex = -1,
}: {
  children: ReactNode;
  game: Game;
  codexAnnotations?: GameAnnotations | null;
  claudeAnnotations?: GameAnnotations | null;
  initialMoveIndex?: number;
}) {
  const totalHalfMoves = getTotalHalfMoves(game);
  const clampedInitialIndex = Math.max(
    -1,
    Math.min(initialMoveIndex, totalHalfMoves - 1)
  );

  const [state, dispatch] = useReducer(gameReducer, {
    game,
    codexAnnotations,
    claudeAnnotations,
    currentMoveIndex: clampedInitialIndex,
    isPlaying: false,
    showFullExplanation: false,
  });

  const value = useMemo(() => {
    const currentHalfMove = getHalfMoveAtIndex(state.game, state.currentMoveIndex);
    const previousHalfMove = getHalfMoveAtIndex(state.game, state.currentMoveIndex - 1);

    return {
      state,
      dispatch,
      currentFen: getFenAtIndex(state.game, state.currentMoveIndex),
      currentHalfMove,
      totalHalfMoves: getTotalHalfMoves(state.game),
      lastMove: currentHalfMove?.from && currentHalfMove?.to
        ? { from: currentHalfMove.from, to: currentHalfMove.to }
        : null,
      codexAnnotations: state.codexAnnotations,
      claudeAnnotations: state.claudeAnnotations,
    };
  }, [state]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error("useGame must be used within a GameProvider");
  }
  return context;
}
