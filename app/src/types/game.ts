export interface Game {
  id: number;
  metadata: GameMetadata;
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
