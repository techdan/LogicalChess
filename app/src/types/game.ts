export interface Game {
  id: number;
  metadata: GameMetadata;
  opening?: MoveExplanation; // Intro text shown at starting position
  moves: Move[];
  diagrams: DiagramPosition[];
}

export interface GameMetadata {
  gameNumber: number;
  white: string;
  black: string;
  location: string;
  year: number;
  opening: string;
  result: "1-0" | "0-1" | "1/2-1/2";
  section: string;
}

export interface Move {
  moveNumber: number;
  white: HalfMove | null;
  black: HalfMove | null;
}

export interface HalfMove {
  san: string;
  uci: string;
  from: string;
  to: string;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PieceType;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastle: "kingside" | "queenside" | null;
  fenAfter: string;
  diagramId?: string;
  explanation: MoveExplanation;
}

export interface MoveExplanation {
  original: string;
  summary: string;
  keyPrinciples: string[];
  alternatives?: AlternativeMove[];
  alternativeAnalysis?: AlternativeAnalysis[];
  source?: ExplanationSource;
}

export interface ExplanationSource {
  hash: string;
  paragraphs: string[];
}

export interface BoardVisualization {
  description: string;
  fen: string;
  highlights: string[];
  arrows?: { from: string; to: string }[];
}

export interface AlternativeAnalysis {
  san: string;
  fullNotation: string;
  fen: string;
  assessment: "best" | "good" | "dubious" | "bad";
  quote: string;
}

export interface AlternativeMove {
  san: string;
  assessment: "good" | "bad" | "inferior" | "interesting";
  explanation: string;
}

export interface DiagramPosition {
  id: string;
  afterMoveIndex: number;
  fen: string;
  originalImagePath?: string;
}

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

export type PreviewCategory =
  | "played-move"
  | "san-reference"
  | "square-reference"
  | "piece-action"
  | "geometric-line"
  | "plan"
  | "alternative-move"
  | "variation-step"
  | "tactical-motif"
  | "weakness-map"
  | "counterfactual"
  | "comparative-diagram";

export interface PreviewItem {
  id: string;
  category: PreviewCategory;
  title: string;
  description: string;
  fen: string;
  highlights: string[];
  arrows?: { from: string; to: string }[];
}

export interface PreviewPayload {
  mode: "single" | "stack";
  items: PreviewItem[];
}

interface BaseAnnotationSegment {
  original: string;
  text: string;
  newParagraph?: boolean;
  notationGloss?: string;
}

export interface TextAnnotationSegment extends BaseAnnotationSegment {
  type: "text";
}

export interface PreviewAnnotationSegment extends BaseAnnotationSegment {
  type: "preview";
  preview: PreviewPayload;
}

export type AnnotationSegment = TextAnnotationSegment | PreviewAnnotationSegment;

export interface HalfMoveAnnotation {
  segments: AnnotationSegment[];
}

export interface MoveAnnotation {
  moveNumber: number;
  white?: HalfMoveAnnotation;
  black?: HalfMoveAnnotation;
}

export interface GameAnnotations {
  gameId: number;
  opening?: HalfMoveAnnotation;
  moves: MoveAnnotation[];
}

// Transitional legacy annotation file types kept for Game 2 compatibility.
export interface LegacyAnnotationSegment {
  type: "text" | "clickable";
  original: string;
  text: string;
  board?: BoardVisualization;
  newParagraph?: boolean;
}

export interface LegacyHalfMoveAnnotation {
  segments: LegacyAnnotationSegment[];
}

export interface LegacyMoveAnnotation {
  moveNumber: number;
  white?: LegacyHalfMoveAnnotation;
  black?: LegacyHalfMoveAnnotation;
}

export interface LegacyGameAnnotations {
  gameId: number;
  annotator: "codex" | "claude";
  opening?: LegacyHalfMoveAnnotation;
  moves: LegacyMoveAnnotation[];
}
