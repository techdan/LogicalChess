import {
  GameAnnotations,
  HalfMoveAnnotation,
  LegacyAnnotationSegment,
  LegacyGameAnnotations,
  PreviewItem,
} from "@/types/game";
import { normalizeBookText } from "@/lib/text";

function buildPreviewItem(
  segment: LegacyAnnotationSegment,
  previewId: string
): PreviewItem | null {
  if (!segment.board) {
    return null;
  }

  return {
    id: `${previewId}-item-0`,
    category: "san-reference",
    title: normalizeBookText(segment.board.description),
    description: normalizeBookText(segment.text),
    fen: segment.board.fen,
    highlights: segment.board.highlights,
    arrows: segment.board.arrows,
  };
}

function adaptHalfMoveAnnotation(
  annotation: { segments: LegacyAnnotationSegment[] } | undefined
): HalfMoveAnnotation | undefined {
  if (!annotation) {
    return undefined;
  }

  return {
    segments: annotation.segments
      .map((segment, segmentIndex) => {
        if (segment.type === "text" || !segment.board) {
          return {
            type: "text" as const,
            original: normalizeBookText(segment.original),
            text: normalizeBookText(segment.text),
            newParagraph: segment.newParagraph,
          };
        }

        const previewId = `legacy-preview-${segmentIndex}`;
        const item = buildPreviewItem(segment, previewId);
        if (!item) {
          return {
            type: "text" as const,
            original: normalizeBookText(segment.original),
            text: normalizeBookText(segment.text),
            newParagraph: segment.newParagraph,
          };
        }

        return {
          type: "preview" as const,
          original: normalizeBookText(segment.original),
          text: normalizeBookText(segment.text),
          newParagraph: segment.newParagraph,
          preview: {
            mode: "single" as const,
            items: [item],
          },
        };
      }),
  };
}

export function adaptLegacyAnnotations(legacy: LegacyGameAnnotations): GameAnnotations {
  return {
    gameId: legacy.gameId,
    opening: adaptHalfMoveAnnotation(legacy.opening),
    moves: legacy.moves.map((move) => ({
      moveNumber: move.moveNumber,
      white: adaptHalfMoveAnnotation(move.white),
      black: adaptHalfMoveAnnotation(move.black),
    })),
  };
}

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
