import { GameAnnotations, HalfMoveAnnotation } from "@/types/game";

export function getAnnotationForMove(
  annotations: GameAnnotations | null,
  moveIndex: number
): HalfMoveAnnotation | null {
  if (!annotations) {
    return null;
  }

  if (moveIndex < 0) {
    return annotations.opening ?? null;
  }

  const moveNumber = Math.floor(moveIndex / 2) + 1;
  const isWhite = moveIndex % 2 === 0;
  const moveAnnotation = annotations.moves.find((candidate) => candidate.moveNumber === moveNumber);

  if (!moveAnnotation) {
    return null;
  }

  return isWhite ? moveAnnotation.white ?? null : moveAnnotation.black ?? null;
}
