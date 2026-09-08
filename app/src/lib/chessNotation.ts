import { HalfMove, PieceType } from "@/types/game";

const PIECE_NAMES: Record<PieceType, string> = {
  p: "Pawn",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
  k: "King",
};

function getPieceName(piece: PieceType): string {
  return PIECE_NAMES[piece];
}

export function getHalfMoveGloss(move: Pick<HalfMove, "san" | "piece" | "to" | "captured" | "promotion" | "isCheck" | "isCheckmate" | "isCastle">): string {
  if (move.san === "Resigns") {
    return "Resigns";
  }

  if (move.isCastle === "kingside") {
    return move.isCheckmate
      ? "Castle kingside, checkmate"
      : move.isCheck
        ? "Castle kingside, check"
        : "Castle kingside";
  }

  if (move.isCastle === "queenside") {
    return move.isCheckmate
      ? "Castle queenside, checkmate"
      : move.isCheck
        ? "Castle queenside, check"
        : "Castle queenside";
  }

  let gloss = move.captured
    ? `${getPieceName(move.piece)} takes on ${move.to}`
    : `${getPieceName(move.piece)} to ${move.to}`;

  if (move.promotion) {
    gloss += `, promotes to ${getPieceName(move.promotion)}`;
  }

  if (move.isCheckmate) {
    gloss += ", checkmate";
  } else if (move.isCheck) {
    gloss += ", check";
  }

  return gloss;
}

export function getMoveNotation(move: HalfMove, moveIndex: number): string {
  const moveNumber = Math.floor(moveIndex / 2) + 1;
  return moveIndex % 2 === 0 ? `${moveNumber}. ${move.san}` : `${moveNumber}... ${move.san}`;
}

export function getMoveWithGloss(move: HalfMove, moveIndex: number): string {
  return `${getMoveNotation(move, moveIndex)} (${getHalfMoveGloss(move)})`;
}
