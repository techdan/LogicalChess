import { JSDOM } from "jsdom";
import { Chess } from "chess.js";
import * as fs from "fs";
import * as path from "path";
import { createHash } from "crypto";
import {
  Game,
  Move,
  HalfMove,
  MoveExplanation,
  ExplanationSource,
  ExplanationSegment,
  DiagramPosition,
  PieceType,
} from "../src/types/game";

// Known moves for Game 2: Liubarski vs Soultanbeieff, Liege 1928
const GAME2_MOVES = [
  "e4", "e5",
  "Nf3", "Nc6",
  "Bc4", "Bc5",
  "c3", "Bb6",
  "d4", "Qe7",
  "O-O", "Nf6",
  "d5", "Nb8",
  "Bd3", "d6",
  "h3", "h6",
  "Qe2", "g5",
  "Nh2", "g4",
  "hxg4", "Rg8",
  "Bxh6", "Nxg4",
  "Be3", "Nxh2",
  "Kxh2", "Qh4+",
  "Kg1", "Qh3",
];

const PIECE_IMAGE_MAP: Record<string, string> = {
  "Image00003.jpg": "N",
  "Image00004.jpg": "K",
  "Image00005.jpg": "Q",
  "Image00006.jpg": "R",
  "Image00007.jpg": "B",
};

const OUTPUT_PATH = path.join(__dirname, "../src/data/games/game-02.json");

function replacePieceImages(html: string): string {
  let result = html;
  for (const [img, piece] of Object.entries(PIECE_IMAGE_MAP)) {
    const regex = new RegExp(`<img[^>]*src=["']${img}["'][^>]*>`, "gi");
    result = result.replace(regex, piece);
  }
  return result;
}

function cleanText(text: string): string {
  return text.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function normalizeApostrophes(text: string): string {
  // Fix corrupted apostrophes that appear as '?' between word characters.
  return text.replace(/(?<=\w)\?(?=\w)/g, "'");
}

function normalizeMojibake(text: string): string {
  // Fix common mojibake from cp1252/utf-8 mixups.
  const replacements: Array<[RegExp, string]> = [
    [/Ã¢â‚¬â„¢/g, "\u2019"],
    [/Ã¢â‚¬Å“/g, "\u201c"],
    [/Ã¢â‚¬Â/g, "\u201d"],
    [/Ã¢â‚¬Ëœ/g, "\u2018"],
    [/Ã¢â‚¬â€œ/g, "\u2013"],
    [/Ã¢â‚¬â€/g, "\u2014"],
    [/Ã¢â‚¬Â¦/g, "\u2026"],
    [/ÃƒÂ /g, "\u00e0"],
    [/ÃƒÂ¢/g, "\u00e2"],
    [/ÃƒÂ§/g, "\u00e7"],
    [/ÃƒÂ¨/g, "\u00e8"],
    [/ÃƒÂ©/g, "\u00e9"],
    [/ÃƒÂª/g, "\u00ea"],
    [/ÃƒÂ«/g, "\u00eb"],
    [/ÃƒÂ®/g, "\u00ee"],
    [/ÃƒÂ¯/g, "\u00ef"],
    [/ÃƒÂ´/g, "\u00f4"],
    [/ÃƒÂ¶/g, "\u00f6"],
    [/ÃƒÂ¹/g, "\u00f9"],
    [/ÃƒÂ»/g, "\u00fb"],
    [/ÃƒÂ¼/g, "\u00fc"],
    [/ÃƒÅ“/g, "\u0152"],
    [/ÃƒÅ¸/g, "\u0178"],
  ];

  let result = text;
  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }

  return result;
}

function normalizeText(text: string): string {
  return normalizeMojibake(normalizeApostrophes(text));
}

// Convert <i>/<em> tags to *asterisks* and clean other HTML.
function convertItalicsToAsterisks(html: string): string {
  return html
    .replace(/<i>(.*?)<\/i>/gi, "*$1*")
    .replace(/<em>(.*?)<\/em>/gi, "*$1*")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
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

function loadPreviousGame(): Game | null {
  if (!fs.existsSync(OUTPUT_PATH)) {
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf-8")) as Game;
  } catch (error) {
    console.warn("Failed to load previous game data:", (error as Error).message);
    return null;
  }
}

function buildExplanationLookup(game: Game | null): Map<string, MoveExplanation> {
  const lookup = new Map<string, MoveExplanation>();
  if (!game) return lookup;

  if (game.opening) {
    lookup.set("intro", game.opening);
  }

  for (const move of game.moves) {
    if (move.white) {
      lookup.set(`${move.moveNumber}w`, move.white.explanation);
    }
    if (move.black) {
      lookup.set(`${move.moveNumber}b`, move.black.explanation);
    }
  }

  const lastMove = game.moves[game.moves.length - 1];
  const resign =
    lastMove?.white?.san === "Resigns"
      ? lastMove.white
      : lastMove?.black?.san === "Resigns"
        ? lastMove.black
        : null;
  if (resign) {
    lookup.set("result", resign.explanation);
  }

  return lookup;
}

// Extract explanations preserving paragraph structure. We include list items so
// "maxims" lists stay attached to the move that introduces them.
function extractExplanations(html: string): Map<string, string[]> {
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const explanations = new Map<string, string[]>();

  const blocks = Array.from(document.querySelectorAll("p, li"));
  let currentMoveKey = "intro";
  let currentParagraphs: string[] = [];

  for (const block of blocks) {
    const isCentered = block.classList?.contains("center");

    if (isCentered) {
      if (currentParagraphs.length > 0) {
        explanations.set(currentMoveKey, currentParagraphs);
        currentParagraphs = [];
      }

      let text = replacePieceImages(block.innerHTML);
      text = normalizeText(cleanText(text));

      if (isResultMarker(text)) {
        currentMoveKey = "result";
        continue;
      }

      // Pattern: "1 e4" or "1 ... e5" or "2 Nf3!"
      const match = text.match(/^(\d+)\s*(\.{3}|\u2026)?\s*([A-Za-z0-9\-+#=x]+)/);
      if (match) {
        const moveNum = match[1];
        const isBlack = !!match[2];
        currentMoveKey = `${moveNum}${isBlack ? "b" : "w"}`;
      }
    } else {
      let text = replacePieceImages(block.innerHTML);
      text = normalizeText(convertItalicsToAsterisks(text));
      if (text.length > 5) {
        currentParagraphs.push(text);
      }
    }
  }

  if (currentParagraphs.length > 0) {
    explanations.set(currentMoveKey, currentParagraphs);
  }

  return explanations;
}

function createSegmentsFromParagraphs(paragraphs: string[]): ExplanationSegment[] {
  return paragraphs.map((original, index) => ({
    type: "text",
    original,
    // Leave Claude/Codex blank for now; UI will fall back to original.
    claude: "",
    codex: "",
    newParagraph: index > 0,
  }));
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
  if (/pin/.test(lowerText) && !/unpin/.test(lowerText)) {
    principles.push("Exploit pins");
  }
  if (/pawn/.test(lowerText) && /king/.test(lowerText) && /weak|loosen|shield/.test(lowerText)) {
    principles.push("Don't weaken king's pawn shield");
  }
  if (/move pieces, not pawns|pieces, not pawns/.test(lowerText)) {
    principles.push("Prioritize piece development");
  }

  return [...new Set(principles)].slice(0, 3);
}

async function buildExplanation(
  paragraphs: string[],
  previous?: MoveExplanation
): Promise<MoveExplanation> {
  const original = paragraphs.join(" ");
  const source = buildSource(paragraphs);

  const previousHash = previous?.source?.hash ?? (previous?.original ? hashText(previous.original) : null);
  const canReuse = previous && previousHash === source.hash && previous.annotated;

  const segments = canReuse ? previous.annotated!.segments : createSegmentsFromParagraphs(paragraphs);

  return {
    original,
    summary: generateSummary(original),
    keyPrinciples: extractPrinciples(original),
    annotated: {
      segments,
    },
    source,
  };
}

async function parseGame2(): Promise<Game> {
  const htmlPath = path.join(__dirname, "../../book/epub_extracted/OEBPS/text00006.html");
  const html = fs.readFileSync(htmlPath, "utf-8");

  const explanations = extractExplanations(html);
  const previousGame = loadPreviousGame();
  const previousExplanations = buildExplanationLookup(previousGame);

  const chess = new Chess();
  const moves: Move[] = [];
  const diagrams: DiagramPosition[] = [];

  // Moves that have diagrams after them, based on (D) markers in the book.
  const diagramAfterMoves = new Set([
    7,  // 4. c3
    9,  // 5. d4
    12, // 6...Nf6
    14, // 7...Nb8
    17, // 9. h3
    23, // 12. hxg4
    31, // 16. Kg1
  ]);

  let halfMoveCount = 0;
  let currentMoveNumber = 0;
  let currentMove: Move | null = null;

  const introParagraphs = explanations.get("intro") || [];
  const opening = introParagraphs.length > 0
    ? await buildExplanation(introParagraphs, previousExplanations.get("intro"))
    : undefined;

  for (let i = 0; i < GAME2_MOVES.length; i++) {
    const san = GAME2_MOVES[i];
    const isWhiteMove = i % 2 === 0;

    try {
      const result = chess.move(san);
      halfMoveCount++;

      if (isWhiteMove) {
        currentMoveNumber++;
      }

      const explanationKey = `${currentMoveNumber}${isWhiteMove ? "w" : "b"}`;
      const originalParagraphs = explanations.get(explanationKey) || [];
      const fenAfter = chess.fen();

      const explanation = await buildExplanation(
        originalParagraphs,
        previousExplanations.get(explanationKey)
      );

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
        isCastle: result.san === "O-O" ? "kingside" : result.san === "O-O-O" ? "queenside" : null,
        fenAfter,
        diagramId: diagramAfterMoves.has(halfMoveCount) ? `diagram-${diagrams.length + 1}` : undefined,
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
    } catch (error) {
      console.error(`Failed to parse move ${i + 1}: ${san}`, (error as Error).message);
    }
  }

  // Add a separate "Resigns" half-move for the result text.
  const resultParagraphs = explanations.get("result") || [];
  if (resultParagraphs.length > 0) {
    const resignExplanation = await buildExplanation(
      resultParagraphs,
      previousExplanations.get("result")
    );
    const resignHalfMove: HalfMove = {
      san: "Resigns",
      uci: "",
      from: "",
      to: "",
      piece: "k",
      isCheck: false,
      isCheckmate: false,
      isCastle: null,
      fenAfter: chess.fen(),
      explanation: resignExplanation,
    };

    const lastMoveWasWhite = GAME2_MOVES.length % 2 === 1;
    if (lastMoveWasWhite) {
      const lastMove = moves[moves.length - 1];
      if (lastMove && !lastMove.black) {
        lastMove.black = resignHalfMove;
      } else {
        moves.push({
          moveNumber: currentMoveNumber,
          white: null,
          black: resignHalfMove,
        });
      }
    } else {
      moves.push({
        moveNumber: currentMoveNumber + 1,
        white: resignHalfMove,
        black: null,
      });
    }
  }

  return {
    id: 2,
    metadata: {
      gameNumber: 2,
      white: "Liubarski",
      black: "Soultanbeieff",
      location: "Liege",
      year: 1928,
      opening: "Giuoco Piano",
      result: "0-1",
      section: "The Kingside Attack",
    },
    opening,
    moves,
    diagrams,
  };
}

(async () => {
  const game = await parseGame2();
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(game, null, 2));
  const totalHalfMoves = game.moves.reduce(
    (acc, m) => acc + (m.white ? 1 : 0) + (m.black ? 1 : 0),
    0
  );
  console.log("\nGame 2 parsed successfully!");
  console.log(`Move pairs: ${game.moves.length}`);
  console.log(`Total half-moves: ${totalHalfMoves}`);
  console.log(`Diagrams: ${game.diagrams.length}`);
  console.log(`Output: ${OUTPUT_PATH}`);
})();
