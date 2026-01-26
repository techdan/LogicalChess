import { JSDOM } from "jsdom";
import { Chess } from "chess.js";
import * as fs from "fs";
import * as path from "path";
import { createHash } from "crypto";
import Anthropic from "@anthropic-ai/sdk";
import {
  Game,
  Move,
  HalfMove,
  MoveExplanation,
  ExplanationSource,
  PieceType,
  DiagramPosition,
  AlternativeAnalysis,
  AnnotatedExplanation,
  ExplanationSegment,
  BoardVisualization,
} from "../src/types/game";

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

const OUTPUT_PATH = path.join(__dirname, "../src/data/games/game-01.json");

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

function normalizeApostrophes(text: string): string {
  // Fix corrupted apostrophes that appear as '?' between word characters.
  return text.replace(/(?<=\w)\?(?=\w)/g, "'");
}

function normalizeMojibake(text: string): string {
  // Fix common mojibake from cp1252/utf-8 mixups.
  const replacements: Array<[RegExp, string]> = [
    [/â€™/g, "’"],
    [/â€œ/g, "“"],
    [/â€/g, "”"],
    [/â€˜/g, "‘"],
    [/â€“/g, "–"],
    [/â€”/g, "—"],
    [/â€¦/g, "…"],
    [/Ã /g, "à"],
    [/Ã¢/g, "â"],
    [/Ã§/g, "ç"],
    [/Ã¨/g, "è"],
    [/Ã©/g, "é"],
    [/Ãª/g, "ê"],
    [/Ã«/g, "ë"],
    [/Ã®/g, "î"],
    [/Ã¯/g, "ï"],
    [/Ã´/g, "ô"],
    [/Ã¶/g, "ö"],
    [/Ã¹/g, "ù"],
    [/Ã»/g, "û"],
    [/Ã¼/g, "ü"],
    [/Ãœ/g, "Ü"],
    [/ÃŸ/g, "ß"],
  ];

  let result = text;
  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }

  // Targeted fix for the common French quote in this book.
  result = result.replace(/\?Sortez les pi\?\?ces!\?/g, "“Sortez les pièces!”");
  result = result.replace(/Sortez les pičces!/g, "Sortez les pièces!");

  return result;
}

function normalizeText(text: string): string {
  return normalizeMojibake(normalizeApostrophes(text));
}

// Convert <i> tags to *asterisks* and clean up other HTML
function convertItalicsToAsterisks(html: string): string {
  return html
    .replace(/<i>(.*?)<\/i>/gi, "*$1*")
    .replace(/<em>(.*?)<\/em>/gi, "*$1*")
    .replace(/<[^>]*>/g, "") // Remove all other HTML tags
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

// Initialize Anthropic client (requires ANTHROPIC_API_KEY env var)
const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

// Use LLM to analyze explanation and generate clickable segments
async function analyzeExplanationWithLLM(
  san: string,
  fen: string,
  paragraphs: string[]
): Promise<ExplanationSegment[] | null> {
  if (!anthropic) {
    console.warn("Skipping LLM analysis: ANTHROPIC_API_KEY not set");
    return null;
  }

  const explanationText = paragraphs.join("\n\n");

  const prompt = `You are analyzing chess move explanations for an interactive learning app.

For move ${san} from position FEN: ${fen}

Analyze this explanation (each paragraph separated by double newline):
---
${explanationText}
---

Return ONLY a valid JSON array with segments that make ALL board position references clickable.

CRITICAL: Make ANY text referencing board positions clickable:

What to make clickable:
✅ Move notations: "h6 or a6" → show those pawn positions
✅ Square references: "on e5 and d4" → highlight those squares
✅ Piece-square descriptions: "knight on f3" → highlight f3
✅ Diagonal/file/rank references: "the f1-bishop can reach a6" → show diagonal
✅ Alternative moves: "2...f6: 'Terrible!'" → show position after f6
✅ Lists of squares: "c5, d5, e5 and f5" → highlight all four
✅ Position descriptions with specific squares

What NOT to make clickable:
❌ Generic text: "This is an excellent move"
❌ Abstract concepts without specific squares: "control the center"

Each segment structure:
{
  "type": "text" | "clickable",
  "original": "Original book text for this segment",
  "modern": "5th-grade simplified version",
  "board": {  // only for clickable type
    "description": "Caption describing the visualization",
    "fen": "position FEN (apply moves from base FEN: ${fen})",
    "highlights": ["f3", "e5", "d4"],
    "arrows": [{"from": "f3", "to": "e5"}]
  },
  "newParagraph": true  // if this starts a new paragraph (not first segment)
}

Modernization rules:
- Use 5th-grade vocabulary
- Keep ALL chess details intact
- Use *asterisks* for emphasis (already present in input)
- Mark paragraph breaks with newParagraph: true

IMPORTANT:
- Split explanation at paragraph boundaries (double newlines in input)
- First segment in each paragraph should have newParagraph: true (except very first segment)
- Keep clickable text natural - don't split mid-sentence unless position changes
- Generate accurate FEN by applying moves from the base position
- Return ONLY the JSON array, no other text

Example output format:
[
  {
    "type": "text",
    "original": "This is an excellent opening move.",
    "modern": "This is a great opening move."
  },
  {
    "type": "clickable",
    "original": "h6 or a6",
    "modern": "h6 or a6",
    "board": {
      "description": "Bad moves: h6 and a6 don't develop pieces",
      "fen": "rnbqkbnr/pppppp1p/7p/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      "highlights": ["h6", "a6"],
      "arrows": []
    }
  },
  {
    "type": "text",
    "original": "These moves are bad.",
    "modern": "These moves are bad.",
    "newParagraph": true
  }
]`;

  try {
    console.log(`Analyzing ${san} with LLM...`);
    const message = await anthropic.messages.create({
      model: "claude-haiku-4-20250604",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const responseText = message.content[0].type === "text"
      ? message.content[0].text
      : "";

    // Extract JSON from response (handle markdown code blocks)
    let jsonText = responseText.trim();
    if (jsonText.startsWith("```json")) {
      jsonText = jsonText.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (jsonText.startsWith("```")) {
      jsonText = jsonText.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    const segments = JSON.parse(jsonText) as ExplanationSegment[];
    console.log(`✓ Generated ${segments.length} segments for ${san}`);
    return segments;
  } catch (error) {
    console.error(`Failed to analyze ${san}:`, error);
    return null;
  }
}

// Extract explanations preserving paragraph structure
function extractExplanations(html: string): Map<string, string[]> {
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const explanations = new Map<string, string[]>();

  const paragraphs = Array.from(document.querySelectorAll("p"));
  let currentMoveKey = "intro";
  let currentParagraphs: string[] = [];

  for (const p of paragraphs) {
    const isCentered = p.classList?.contains("center");

    if (isCentered) {
      // Save previous explanation
      if (currentParagraphs.length > 0) {
        explanations.set(currentMoveKey, currentParagraphs);
        currentParagraphs = [];
      }

      // Extract move from centered paragraph
      let text = replacePieceImages(p.innerHTML);
      text = normalizeText(cleanText(text));

      if (isResultMarker(text)) {
        currentMoveKey = "result";
        continue;
      }

      // Pattern: "1 e4" or "1 ... e5" or "2 Nf3!"
      const match = text.match(/^(\d+)\s*(\.{3}|…)?\s*([A-Za-z0-9\-+#=x]+)/);
      if (match) {
        const moveNum = match[1];
        const isBlack = !!match[2];
        currentMoveKey = `${moveNum}${isBlack ? "b" : "w"}`;
      }
    } else {
      // Regular paragraph - preserve with italics converted to asterisks
      let text = replacePieceImages(p.innerHTML);
      text = normalizeText(convertItalicsToAsterisks(text));
      if (text.length > 10) {
        currentParagraphs.push(text);
      }
    }
  }

  // Save last explanation
  if (currentParagraphs.length > 0) {
    explanations.set(currentMoveKey, currentParagraphs);
  }

  return explanations;
}

// Create segments from paragraphs with proper newParagraph flags
function createSegmentsFromParagraphs(
  originalParagraphs: string[],
  modernizedParagraphs: string[]
): ExplanationSegment[] {
  const segments: ExplanationSegment[] = [];

  for (let i = 0; i < originalParagraphs.length; i++) {
    const original = originalParagraphs[i];
    const modern = modernizedParagraphs[i] || original;

    segments.push({
      type: "text",
      original,
      modern,
      newParagraph: i > 0, // First paragraph doesn't need newParagraph flag
    });
  }

  return segments;
}

async function buildExplanation(
  san: string,
  fenAfter: string,
  originalParagraphs: string[],
  previous?: MoveExplanation
): Promise<MoveExplanation> {
  const originalText = originalParagraphs.join(" ");
  const modernizedParagraphs = originalParagraphs.map((p) => modernizeText(p));
  const modernizedText = modernizedParagraphs.join(" ");
  const source = buildSource(originalParagraphs);

  const previousHash = previous?.source?.hash
    ? previous.source.hash
    : previous?.original
      ? hashText(previous.original)
      : null;
  const canReuse = previous && previousHash === source.hash;

  let annotatedSegments: ExplanationSegment[] | null = null;
  if (canReuse && previous?.annotated) {
    annotatedSegments = previous.annotated.segments;
  } else if (originalParagraphs.length > 0) {
    annotatedSegments = await analyzeExplanationWithLLM(
      san,
      fenAfter,
      originalParagraphs
    );
  }

  const modernized = canReuse && previous?.modernized
    ? previous.modernized
    : modernizedText;

  return {
    original: originalText,
    modernized,
    summary: generateSummary(originalText),
    keyPrinciples: extractPrinciples(originalText),
    annotated: {
      segments: annotatedSegments
        || createSegmentsFromParagraphs(originalParagraphs, modernizedParagraphs),
    },
    source,
  };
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

// Modernization replacements - simplify archaic language
const MODERNIZATION_RULES: Array<[RegExp, string]> = [
  // Archaic phrases
  [/in compliance with the precept/gi, "following the rule"],
  [/the cogency of this principle/gi, "why this rule works"],
  [/One reason for the cogency of this principle is that/gi, "Why? Because"],
  [/futile speculation/gi, "useless guessing"],
  [/positional judgement/gi, "chess sense"],
  [/a potent secret weapon/gi, "a powerful tool"],
  [/eliminates from consideration/gi, "rules out"],
  [/devotes much thought/gi, "spends a lot of time thinking about"],
  [/violations of principle/gi, "bad moves"],
  [/I would caution you/gi, "Keep in mind"],
  [/Let me hasten to assure you/gi, "Don't worry"],
  [/you will note that/gi, "notice that"],
  [/At this point/gi, "Now"],
  [/\bsince\b/gi, "because"],
  [/\bwhence\b/gi, "from where"],
  [/\bhence\b/gi, "so"],
  [/\bthus\b/gi, "so"],
  [/\btherefore\b/gi, "so"],
  [/\bmoreover\b/gi, "also"],
  [/\bfurthermore\b/gi, "also"],
  [/\bhowever\b/gi, "but"],
  [/\bnevertheless\b/gi, "but"],
  [/\bwhereupon\b/gi, "then"],
  [/facilitates/gi, "helps"],
  [/utilizes/gi, "uses"],
  [/commences/gi, "starts"],
  [/endeavour/gi, "try"],
  [/endeavor/gi, "try"],
  [/ascertain/gi, "find out"],
  [/subsequently/gi, "later"],
  [/prior to/gi, "before"],
  [/in order to/gi, "to"],
  [/a great many/gi, "many"],
  [/at the present time/gi, "now"],
  [/in the event that/gi, "if"],
  [/with regard to/gi, "about"],
  [/in the vicinity of/gi, "near"],
  [/\bquite\b/gi, "very"],
  [/\brather\b/gi, "pretty"],
  [/\bindeed\b/gi, "really"],
  [/\bprecept\b/gi, "rule"],
  [/\bmaxim\b/gi, "guideline"],
  // Keep chess clarity
  [/centre/gi, "center"],
];

function modernizeText(original: string): string {
  if (!original) return "";

  let text = original;

  // Apply replacement rules
  for (const [pattern, replacement] of MODERNIZATION_RULES) {
    text = text.replace(pattern, replacement);
  }

  // Clean up double spaces
  text = text.replace(/\s+/g, " ").trim();

  return text;
}

// Extract alternative moves analysis for move 2 (Nf3)
function extractMove2Alternatives(fenBefore: string): AlternativeAnalysis[] {
  const chess = new Chess(fenBefore);

  const alternatives: AlternativeAnalysis[] = [
    {
      san: "f6",
      fullNotation: "2...f6",
      fen: "",
      assessment: "bad",
      quote: "Terrible! My f-pawn occupies a square that should be reserved for the knight and it also blocks the queen's path along the diagonal. And I've moved a pawn when I should be developing pieces.",
    },
    {
      san: "Qf6",
      fullNotation: "2...Qf6",
      fen: "",
      assessment: "bad",
      quote: "Bad, because my knight belongs at f6, not the queen. Also, I'm wasting the power of my strongest piece to defend a pawn.",
    },
    {
      san: "Qe7",
      fullNotation: "2...Qe7",
      fen: "",
      assessment: "dubious",
      quote: "This shuts the f8-bishop in, while my queen is doing a job which a lesser piece could handle.",
    },
    {
      san: "Bd6",
      fullNotation: "2...Bd6",
      fen: "",
      assessment: "dubious",
      quote: "I've developed a piece, but the d-pawn is obstructed, and my c8-bishop may be buried alive.",
    },
    {
      san: "d6",
      fullNotation: "2...d6",
      fen: "",
      assessment: "good",
      quote: "Not bad, because it gives the c8-bishop an outlet. But wait - it limits the range of the f8-bishop, and again I've moved a pawn when I should be putting pieces to work.",
    },
    {
      san: "Nc6",
      fullNotation: "2...Nc6",
      fen: "",
      assessment: "best",
      quote: "Eureka! This must be best, because I have developed a piece to its most suitable square and protected the e-pawn at the same time.",
    },
  ];

  // Generate FEN for each alternative
  for (const alt of alternatives) {
    const testChess = new Chess(fenBefore);
    try {
      testChess.move(alt.san);
      alt.fen = testChess.fen();
    } catch {
      console.warn(`Could not generate FEN for ${alt.san}`);
      alt.fen = fenBefore;
    }
  }

  return alternatives;
}

// Extract board visualizations from explanation text
function extractBoardAnnotations(
  text: string,
  fenAfter: string,
  moveKey: string
): AnnotatedExplanation | undefined {
  // For move 2w (Nf3), create annotation for knight pressure on e5 and d4
  if (moveKey === "2w") {
    const segments: ExplanationSegment[] = [];

    // Find the text about knight pressure
    const knightPressureMatch = text.match(
      /(The knight exerts pressure on two of the strategically important squares in the centre, e5 and d4\.)/i
    );

    if (knightPressureMatch) {
      const beforeText = text.substring(0, text.indexOf(knightPressureMatch[0]));
      const afterText = text.substring(
        text.indexOf(knightPressureMatch[0]) + knightPressureMatch[0].length
      );

      if (beforeText.trim()) {
        segments.push({ type: "text", text: beforeText.trim() });
      }

      segments.push({ type: "text", text: knightPressureMatch[0] });

      const boardViz: BoardVisualization = {
        description: "Knight on f3 controls e5 and d4",
        fen: fenAfter,
        highlights: ["f3", "e5", "d4"],
        arrows: [
          { from: "f3", to: "e5" },
          { from: "f3", to: "d4" },
        ],
      };
      segments.push({ type: "board", board: boardViz });

      if (afterText.trim()) {
        segments.push({ type: "text", text: afterText.trim() });
      }

      return { segments };
    }
  }

  return undefined;
}

async function parseGame1(): Promise<Game> {
  const htmlPath = path.join(
    __dirname,
    "../../book/epub_extracted/OEBPS/text00005.html"
  );
  const html = fs.readFileSync(htmlPath, "utf-8");

  // Extract explanations from HTML
  const explanations = extractExplanations(html);
  const previousGame = loadPreviousGame();
  const previousExplanations = buildExplanationLookup(previousGame);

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

  const introParagraphs = explanations.get("intro") || [];
  const opening = introParagraphs.length > 0
    ? await buildExplanation(
      "Intro",
      chess.fen(),
      introParagraphs,
      previousExplanations.get("intro")
    )
    : undefined;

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
      const originalParagraphs = explanations.get(explanationKey) || [];
      const fenAfter = chess.fen();

      const explanation = await buildExplanation(
        result.san,
        fenAfter,
        originalParagraphs,
        previousExplanations.get(explanationKey)
      );

      // For move 2w (Nf3), extract alternative analysis
      // The alternatives are Black's responses to Nf3, so use fenAfter (position after Nf3)
      const alternativeAnalysis =
        explanationKey === "2w" ? extractMove2Alternatives(fenAfter) : undefined;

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
        explanation: {
          ...explanation,
          alternativeAnalysis,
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

  const resultParagraphs = explanations.get("result") || [];
  if (resultParagraphs.length > 0) {
    const resignExplanation = await buildExplanation(
      "Resigns",
      chess.fen(),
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

    const lastMoveWasWhite = GAME1_MOVES.length % 2 === 1;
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
    opening,
    moves,
    diagrams,
  };
}

// Run the parser
(async () => {
  const game = await parseGame1();
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(game, null, 2));
  console.log(`\nGame 1 parsed successfully!`);
  console.log(`Move pairs: ${game.moves.length}`);
  console.log(`Total half-moves: ${game.moves.reduce((acc, m) => acc + (m.white ? 1 : 0) + (m.black ? 1 : 0), 0)}`);
  console.log(`Diagrams: ${game.diagrams.length}`);
  console.log(`Output: ${OUTPUT_PATH}`);
})();
