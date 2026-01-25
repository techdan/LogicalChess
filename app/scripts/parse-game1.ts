import { JSDOM } from "jsdom";
import { Chess } from "chess.js";
import * as fs from "fs";
import * as path from "path";
import { Game, Move, HalfMove, PieceType, DiagramPosition } from "../src/types/game";

// Known moves for Game 1: von Scheve vs Teichmann, Berlin 1907
const GAME1_MOVES = [
  "e4", "e5",
  "Nf3", "Nc6",
  "Bc4", "Bc5",
  "c3", "Qe7",
  "O-O", "d6",
  "d4", "Bb6",
  "a4", "a6",
  "a5", "Ba7",
  "h3", "Nf6",
  "dxe5", "Nxe5",
  "Nxe5", "Qxe5",
  "Nd2", "Bxh3",
  "gxh3", "Qg3+",
  "Kh1", "Qxh3+",
  "Kg1", "Ng4",
  "Nf3", "Qg3+",
  "Kh1", "Bxf2",
];

const PIECE_IMAGE_MAP: Record<string, string> = {
  "Image00003.jpg": "N",
  "Image00004.jpg": "K",
  "Image00005.jpg": "Q",
  "Image00006.jpg": "R",
  "Image00007.jpg": "B",
};

function replacePieceImages(html: string): string {
  let result = html;
  for (const [img, piece] of Object.entries(PIECE_IMAGE_MAP)) {
    const regex = new RegExp(`<img[^>]*src=["']${img}["'][^>]*>`, "gi");
    result = result.replace(regex, piece);
  }
  return result;
}

function cleanText(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractExplanations(html: string): Map<string, string> {
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const explanations = new Map<string, string>();

  const paragraphs = Array.from(document.querySelectorAll("p"));
  let currentMoveKey = "intro";
  let currentText: string[] = [];

  for (const p of paragraphs) {
    const isCentered = p.classList?.contains("center");

    if (isCentered) {
      // Save previous explanation
      if (currentText.length > 0) {
        explanations.set(currentMoveKey, currentText.join(" ").trim());
        currentText = [];
      }

      // Extract move from centered paragraph
      let text = replacePieceImages(p.innerHTML);
      text = cleanText(text);

      // Pattern: "1 e4" or "1 ... e5" or "2 Nf3!"
      const match = text.match(/^(\d+)\s*(\.{3}|…)?\s*([A-Za-z0-9\-+#=x]+)/);
      if (match) {
        const moveNum = match[1];
        const isBlack = !!match[2];
        currentMoveKey = `${moveNum}${isBlack ? "b" : "w"}`;
      }
    } else {
      // Regular paragraph - add to explanation
      let text = replacePieceImages(p.innerHTML);
      text = cleanText(text);
      if (text.length > 10) {
        currentText.push(text);
      }
    }
  }

  // Save last explanation
  if (currentText.length > 0) {
    explanations.set(currentMoveKey, currentText.join(" ").trim());
  }

  return explanations;
}

function generateSummary(text: string): string {
  if (!text) return "";
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 15);
  if (sentences.length === 0) return text.slice(0, 150).trim();
  if (sentences.length === 1) return sentences[0].trim() + ".";
  return sentences.slice(0, 2).join(". ").trim() + ".";
}

function extractPrinciples(text: string): string[] {
  if (!text) return [];
  const principles: string[] = [];
  const lowerText = text.toLowerCase();

  if (/centre|center/.test(lowerText) && /control|occupy|important/.test(lowerText)) {
    principles.push("Control the center");
  }
  if (/develop/.test(lowerText) && /piece/.test(lowerText)) {
    principles.push("Develop pieces");
  }
  if (/castle/.test(lowerText) && /early|king|safe/.test(lowerText)) {
    principles.push("Castle early");
  }
  if (/knight.*before.*bishop/.test(lowerText)) {
    principles.push("Knights before bishops");
  }
  if (/threat/.test(lowerText) && /develop|attack|tempo/.test(lowerText)) {
    principles.push("Develop with threats");
  }
  if (/open.*line/.test(lowerText) && /development|superior/.test(lowerText)) {
    principles.push("Open lines favor better development");
  }
  if (/pawn.*king/.test(lowerText) && /weaken|loosen|move/.test(lowerText)) {
    principles.push("Don't weaken king's pawn shield");
  }
  if (/pin/.test(lowerText) && !/unpin/.test(lowerText)) {
    principles.push("Exploit pins");
  }
  if (/centrali[sz]ed|centre|center/.test(lowerText) && /knight|piece/.test(lowerText) && /power|strong/.test(lowerText)) {
    principles.push("Centralized pieces are powerful");
  }

  return [...new Set(principles)].slice(0, 3);
}

function parseGame1(): Game {
  const htmlPath = path.join(
    __dirname,
    "../../epub_extracted/OEBPS/text00005.html"
  );
  const html = fs.readFileSync(htmlPath, "utf-8");

  // Extract explanations from HTML
  const explanations = extractExplanations(html);

  // Parse the game using chess.js
  const chess = new Chess();
  const moves: Move[] = [];
  const diagrams: DiagramPosition[] = [];

  // Moves that have diagrams after them (based on (D) markers in the book)
  const diagramAfterMoves = new Set([
    3, // After 2. Nf3
    5, // After 3. Bc4
    7, // After 4. c3
    13, // After 7. a4
    17, // After 9. h3
    21, // After 10...Nxe5
    23, // After 11...Qxe5
    31, // After 15...Ng4
    33, // After 17. Kh1
  ]);

  let halfMoveCount = 0;
  let currentMoveNumber = 0;
  let currentMove: Move | null = null;

  for (let i = 0; i < GAME1_MOVES.length; i++) {
    const san = GAME1_MOVES[i];
    const isWhiteMove = i % 2 === 0;

    try {
      const result = chess.move(san);
      halfMoveCount++;

      if (isWhiteMove) {
        currentMoveNumber++;
      }

      const explanationKey = `${currentMoveNumber}${isWhiteMove ? "w" : "b"}`;
      const originalText = explanations.get(explanationKey) || "";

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
        fenAfter: chess.fen(),
        diagramId: diagramAfterMoves.has(halfMoveCount)
          ? `diagram-${diagrams.length + 1}`
          : undefined,
        explanation: {
          original: originalText,
          summary: generateSummary(originalText),
          keyPrinciples: extractPrinciples(originalText),
        },
      };

      // Add diagram if this move has one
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
      } else {
        if (currentMove) {
          currentMove.black = halfMove;
        }
      }
    } catch (e) {
      console.error(`Failed to parse move ${i + 1}: ${san}`, (e as Error).message);
    }
  }

  return {
    id: 1,
    metadata: {
      gameNumber: 1,
      white: "von Scheve",
      black: "Teichmann",
      location: "Berlin",
      year: 1907,
      opening: "Giuoco Piano",
      result: "0-1",
      section: "The Kingside Attack",
    },
    moves,
    diagrams,
  };
}

// Run the parser
const game = parseGame1();
const outputPath = path.join(__dirname, "../src/data/games/game-01.json");
fs.writeFileSync(outputPath, JSON.stringify(game, null, 2));
console.log(`Game 1 parsed successfully!`);
console.log(`Move pairs: ${game.moves.length}`);
console.log(`Total half-moves: ${game.moves.reduce((acc, m) => acc + (m.white ? 1 : 0) + (m.black ? 1 : 0), 0)}`);
console.log(`Diagrams: ${game.diagrams.length}`);
console.log(`Output: ${outputPath}`);
