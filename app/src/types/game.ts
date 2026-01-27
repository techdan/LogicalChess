export interface Game {
  id: number;
  metadata: GameMetadata;
  opening?: MoveExplanation;      // Intro text shown at starting position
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
  annotated?: AnnotatedExplanation;
  alternativeAnalysis?: AlternativeAnalysis[];
  source?: ExplanationSource;
}

export interface ExplanationSource {
  hash: string;
  paragraphs: string[];
}

export interface AnnotatedExplanation {
  segments: ExplanationSegment[];
}

export interface ExplanationSegment {
  type: "text" | "board" | "clickable";
  text?: string;              // Legacy: single text field
  original?: string;          // Original book text for this segment
  modern?: string;            // Legacy: generic simplified text (deprecated, use claude/codex)
  claude?: string;            // Claude Sonnet's modernization (5th-grade level)
  codex?: string;             // Codex's modernization (5th-grade level)
  board?: BoardVisualization; // Board visualization (for clickable/board types)
  newParagraph?: boolean;     // If true, start a new paragraph before this segment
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
