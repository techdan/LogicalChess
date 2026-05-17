import { JSDOM } from "jsdom";
import { Chess } from "chess.js";
import * as fs from "fs";
import * as path from "path";
import { createHash } from "crypto";
import {
  DiagramPosition,
  ExplanationSource,
  Game,
  HalfMove,
  Move,
  MoveExplanation,
  PieceType,
} from "../src/types/game";

// Known moves for Game 3: Colle vs Delvaux, Gand-Terneuzen 1929.
const GAME3_MOVES = [
  "d4", "d5",
  "Nf3", "Nf6",
  "e3", "e6",
  "Bd3", "c5",
  "c3", "Nc6",
  "Nbd2", "Be7",
  "O-O", "c4",
  "Bc2", "b5",
  "e4", "dxe4",
  "Nxe4", "O-O",
  "Qe2", "Bb7",
  "Nfg5", "h6",
  "Nxf6+", "Bxf6",
  "Qe4", "g6",
  "Nxe6", "fxe6",
  "Qxg6+", "Bg7",
  "Qh7+", "Kf7",
  "Bg6+", "Kf6",
  "Bh5", "Ne7",
  "Bxh6", "Rg8",
  "h4", "Bxh6",
  "Qf7#",
];

const PIECE_IMAGE_MAP: Record<string, string> = {
  "Image00003.jpg": "N",
  "Image00004.jpg": "K",
  "Image00005.jpg": "Q",
  "Image00006.jpg": "R",
  "Image00007.jpg": "B",
};

const OUTPUT_PATH = path.join(__dirname, "../src/data/games/game-03.json");

function replacePieceImages(html: string): string {
  let result = html;
  for (const [img, piece] of Object.entries(PIECE_IMAGE_MAP)) {
    const regex = new RegExp(`<img[^>]*src=["']${img}["'][^>]*>`, "gi");
    result = result.replace(regex, piece);
  }
  return result;
}

function normalizeMojibake(text: string): string {
  return text
    .replace(/\u00e2\u20ac\u2122/g, "'")
    .replace(/\u00e2\u20ac\u02dc/g, "'")
    .replace(/\u00e2\u20ac\u0153/g, '"')
    .replace(/\u00e2\u20ac\u009d/g, '"')
    .replace(/\u00e2\u20ac\u201c/g, "-")
    .replace(/\u00e2\u20ac\u201d/g, "-")
    .replace(/\u00e2\u20ac\u00a6/g, "...")
    .replace(/\u00c3\u00a9/g, "e")
    .replace(/\u00c3\u00a8/g, "e");
}

function normalizeNotationSpacing(text: string): string {
  return text
    .replace(/\b([KQRBN])\s+([a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)/g, "$1$2")
    .replace(/\bK\s+h[l1]\b/g, "Kh1")
    .replace(/\bR\s+ae[l1]\b/g, "Rae1")
    .replace(/\(l-0\)/g, "(1-0)")
    .replace(/\b0-0-0\b/g, "O-O-O")
    .replace(/\b0-0\b/g, "O-O");
}

function normalizeText(text: string): string {
  return normalizeNotationSpacing(normalizeMojibake(text));
}

function cleanText(text: string): string {
  return normalizeText(
    text
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function convertItalicsToAsterisks(html: string): string {
  return cleanText(
    html
      .replace(/<i>(.*?)<\/i>/gi, "*$1*")
      .replace(/<em>(.*?)<\/em>/gi, "*$1*")
  );
}

function isResultMarker(text: string): boolean {
  const normalized = text.replace(/\s+/g, "");
  return normalized === "1-0" || normalized === "0-1" || normalized === "1/2-1/2";
}

function normalizeForHash(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function hashText(text: string): string {
  return createHash("sha1").update(normalizeForHash(text)).digest("hex");
}

function buildSource(paragraphs: string[]): ExplanationSource {
  const originalText = paragraphs.join(" ");
  return {
    hash: hashText(originalText),
    paragraphs,
  };
}

function getOrderedTextElements(document: Document): Element[] {
  return Array.from(document.querySelectorAll("p, li"));
}

function extractExplanations(html: string): Map<string, string[]> {
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const explanations = new Map<string, string[]>();

  let currentMoveKey = "intro";
  let currentParagraphs: string[] = [];

  for (const element of getOrderedTextElements(document)) {
    const isCentered =
      element.tagName.toLowerCase() === "p" && element.classList?.contains("center");

    if (isCentered) {
      if (currentParagraphs.length > 0) {
        explanations.set(currentMoveKey, currentParagraphs);
        currentParagraphs = [];
      }

      const text = cleanText(replacePieceImages(element.innerHTML));

      if (isResultMarker(text)) {
        currentMoveKey = "result";
        continue;
      }

      const match = text.match(/^(\d+)\s*(?:\.{3}|\.{2,}|\u2026)?/);
      if (match) {
        const moveNum = match[1];
        const isBlack = /\.\.\.|\u2026/.test(text);
        currentMoveKey = `${moveNum}${isBlack ? "b" : "w"}`;
      }
    } else {
      const text = convertItalicsToAsterisks(replacePieceImages(element.innerHTML));
      if (text.length > 1) {
        currentParagraphs.push(text);
      }
    }
  }

  if (currentParagraphs.length > 0) {
    explanations.set(currentMoveKey, currentParagraphs);
  }

  return explanations;
}

async function buildExplanation(originalParagraphs: string[]): Promise<MoveExplanation> {
  const originalText = originalParagraphs.join(" ");
  const source = buildSource(originalParagraphs);

  return {
    original: originalText,
    summary: generateSummary(originalText),
    keyPrinciples: extractPrinciples(originalText),
    source,
  };
}

function generateSummary(text: string): string {
  if (!text) return "";
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 15);
  if (sentences.length === 0) return text.slice(0, 150).trim();
  if (sentences.length === 1) return `${sentences[0].trim()}.`;
  return `${sentences.slice(0, 2).join(". ").trim()}.`;
}

function extractPrinciples(text: string): string[] {
  if (!text) return [];
  const principles: string[] = [];
  const lowerText = text.toLowerCase();

  if (/centre|center/.test(lowerText) && /control|dominate|seize|vital/.test(lowerText)) {
    principles.push("Control the center");
  }
  if (/develop|development|mobilized|back rank/.test(lowerText)) {
    principles.push("Develop pieces");
  }
  if (/castle|king.*safety|rook comes out/.test(lowerText)) {
    principles.push("Castle early");
  }
  if (/pressure/.test(lowerText) && /e4|centre|center|pawn/.test(lowerText)) {
    principles.push("Build pressure before breaking");
  }
  if (/counterplay/.test(lowerText) && /centre|center|fluid/.test(lowerText)) {
    principles.push("Meet flank attacks with central counterplay");
  }
  if (/weakness|breach|pawn.*king|pawns defending the king/.test(lowerText)) {
    principles.push("Create targets near the king");
  }
  if (/threat|mate|attack/.test(lowerText)) {
    principles.push("Attack with forcing moves");
  }
  if (/overworked|serving two masters/.test(lowerText)) {
    principles.push("Overload defenders");
  }

  return [...new Set(principles)].slice(0, 3);
}

async function parseGame3(): Promise<Game> {
  const htmlPath = path.join(
    __dirname,
    "../../book/epub_extracted/OEBPS/text00007.html"
  );
  const html = fs.readFileSync(htmlPath, "utf-8");
  const explanations = extractExplanations(html);

  const chess = new Chess();
  const moves: Move[] = [];
  const diagrams: DiagramPosition[] = [];

  const diagramAfterMoves = new Set([
    6, // After 3...e6
    11, // After 6. Nbd2
    16, // After 8...b5
    19, // After 10. Nxe4
    28, // After 14...g6
    31, // After 16. Qxg6+
    37, // After 19. Bh5
  ]);

  let halfMoveCount = 0;
  let currentMoveNumber = 0;
  let currentMove: Move | null = null;

  const introParagraphs = explanations.get("intro") || [];
  const opening = introParagraphs.length > 0
    ? await buildExplanation(introParagraphs)
    : undefined;

  for (let i = 0; i < GAME3_MOVES.length; i++) {
    const san = GAME3_MOVES[i];
    const isWhiteMove = i % 2 === 0;

    const result = chess.move(san);
    halfMoveCount++;

    if (isWhiteMove) {
      currentMoveNumber++;
    }

    const explanationKey = `${currentMoveNumber}${isWhiteMove ? "w" : "b"}`;
    const originalParagraphs = explanations.get(explanationKey) || [];
    const fenAfter = chess.fen();
    const explanation = await buildExplanation(originalParagraphs);

    const halfMove: HalfMove = {
      san: result.san,
      uci: result.from + result.to + (result.promotion || ""),
      from: result.from,
      to: result.to,
      piece: result.piece as PieceType,
      captured: result.captured as PieceType | undefined,
      promotion: result.promotion as PieceType | undefined,
      isCheck: result.san.includes("+"),
      isCheckmate: result.san.includes("#"),
      isCastle: result.san === "O-O"
        ? "kingside"
        : result.san === "O-O-O"
        ? "queenside"
        : null,
      fenAfter,
      diagramId: diagramAfterMoves.has(halfMoveCount)
        ? `diagram-${diagrams.length + 1}`
        : undefined,
      explanation,
    };

    if (diagramAfterMoves.has(halfMoveCount)) {
      diagrams.push({
        id: `diagram-${diagrams.length + 1}`,
        afterMoveIndex: halfMoveCount - 1,
        fen: chess.fen(),
      });
    }

    if (isWhiteMove) {
      currentMove = {
        moveNumber: currentMoveNumber,
        white: halfMove,
        black: null,
      };
      moves.push(currentMove);
    } else if (currentMove) {
      currentMove.black = halfMove;
    }
  }

  return {
    id: 3,
    metadata: {
      gameNumber: 3,
      white: "Colle",
      black: "Delvaux",
      location: "Gand-Terneuzen",
      year: 1929,
      opening: "Colle System",
      result: "1-0",
      section: "The Kingside Attack",
    },
    opening,
    moves,
    diagrams,
  };
}

(async () => {
  const game = await parseGame3();
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(game, null, 2)}\n`);
  console.log("\nGame 3 parsed successfully!");
  console.log(`Move pairs: ${game.moves.length}`);
  console.log(
    `Total half-moves: ${game.moves.reduce(
      (acc, m) => acc + (m.white ? 1 : 0) + (m.black ? 1 : 0),
      0
    )}`
  );
  console.log(`Diagrams: ${game.diagrams.length}`);
  console.log(`Output: ${OUTPUT_PATH}`);
})();
