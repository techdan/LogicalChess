import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { Chess, Move as ChessMove } from "chess.js";
import type {
  AnnotationSegment,
  Game,
  GameAnnotations,
  LegacyGameAnnotations,
  PreviewItem,
} from "../src/types/game.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_PATH = path.join(__dirname, "../src/data/games/game-01.annotation.json");
const game = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../src/data/games/game-01.json"), "utf-8")
) as Game;
const legacyAnnotations = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../src/data/games/game-01.claude.json"), "utf-8")
) as LegacyGameAnnotations;

const MOJIBAKE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/â€™/g, "’"],
  [/â€˜/g, "‘"],
  [/â€œ/g, "“"],
  [/â€/g, "”"],
  [/â€“/g, "–"],
  [/â€”/g, "—"],
  [/â€¦/g, "…"],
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
  [/Ã€/g, "À"],
  [/Ã‡/g, "Ç"],
  [/Ãœ/g, "Ü"],
  [/ÃŸ/g, "ß"],
  [/Ã /g, "à"],
  [/Ã¢/g, "â"],
  [/Ã§/g, "ç"],
];

function normalizeBookText(text: string): string {
  let normalized = text;
  for (const [pattern, replacement] of MOJIBAKE_REPLACEMENTS) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized;
}

function adaptLegacyAnnotations(legacy: LegacyGameAnnotations): GameAnnotations {
  const adaptHalfMove = (annotation: LegacyGameAnnotations["opening"]) => {
    if (!annotation) {
      return undefined;
    }

    return {
      segments: annotation.segments.map((segment, segmentIndex) => {
        if (segment.type === "text" || !segment.board) {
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
            items: [
              {
                id: `legacy-preview-${segmentIndex}-item-0`,
                category: "san-reference" as const,
                title: normalizeBookText(segment.board.description),
                description: normalizeBookText(segment.text),
                fen: segment.board.fen,
                highlights: segment.board.highlights,
                arrows: segment.board.arrows,
              },
            ],
          },
        };
      }),
    };
  };

  return {
    gameId: legacy.gameId,
    opening: adaptHalfMove(legacy.opening),
    moves: legacy.moves.map((move) => ({
      moveNumber: move.moveNumber,
      white: adaptHalfMove(move.white),
      black: adaptHalfMove(move.black),
    })),
  };
}

function getHalfMove(gameData: Game, moveNumber: number, color: "white" | "black") {
  const move = gameData.moves.find((candidate) => candidate.moveNumber === moveNumber);
  return color === "white" ? move?.white ?? null : move?.black ?? null;
}

function getPieceName(piece: ChessMove["piece"]) {
  switch (piece) {
    case "p":
      return "Pawn";
    case "n":
      return "Knight";
    case "b":
      return "Bishop";
    case "r":
      return "Rook";
    case "q":
      return "Queen";
    case "k":
      return "King";
  }
}

function getMoveGloss(move: ChessMove) {
  if (move.san === "O-O") {
    return "Castle kingside";
  }

  if (move.san === "O-O-O") {
    return "Castle queenside";
  }

  let gloss = move.captured
    ? `${getPieceName(move.piece)} takes on ${move.to}`
    : `${getPieceName(move.piece)} to ${move.to}`;

  if (move.promotion) {
    gloss += `, promotes to ${getPieceName(move.promotion)}`;
  }

  if (move.san.includes("#")) {
    gloss += ", checkmate";
  } else if (move.san.includes("+")) {
    gloss += ", check";
  }

  return gloss;
}

function buildPreviewItemFromSan({
  id,
  fenBefore,
  san,
  label,
  description,
  highlights,
  arrows,
}: {
  id: string;
  fenBefore: string;
  san: string;
  label: string;
  description: string;
  highlights: string[];
  arrows?: { from: string; to: string }[];
}): PreviewItem {
  const chess = new Chess(fenBefore);
  const result = chess.move(san);

  if (!result) {
    throw new Error(`Could not replay ${san} from ${fenBefore}`);
  }

  return {
    id,
    category: "san-reference",
    title: `${label} (${getMoveGloss(result)})`,
    description: normalizeBookText(description),
    fen: chess.fen(),
    highlights,
    arrows: arrows ?? [{ from: result.from, to: result.to }],
  };
}

function getPreviewItem(segments: AnnotationSegment[], index: number): PreviewItem {
  const segment = segments[index];
  if (segment?.type !== "preview") {
    throw new Error(`Segment ${index} is not a preview segment`);
  }

  return segment.preview.items[0];
}

function replaceHalfMoveSegments(
  annotations: GameAnnotations,
  moveNumber: number,
  color: "white" | "black",
  segments: AnnotationSegment[]
) {
  const move = annotations.moves.find((candidate) => candidate.moveNumber === moveNumber);
  if (!move) {
    throw new Error(`Could not find move ${moveNumber}`);
  }

  move[color] = { segments };
}

function buildMove2WhiteSegments(baseSegments: AnnotationSegment[]): AnnotationSegment[] {
  const move = getHalfMove(game, 2, "white");
  if (!move?.explanation.alternativeAnalysis) {
    throw new Error("Game 1 move 2 white is missing alternative analysis");
  }

  const alternativeItems = move.explanation.alternativeAnalysis.map((alternative) =>
    buildPreviewItemFromSan({
      id: `game-01-move-02w-alt-${alternative.san.toLowerCase()}`,
      fenBefore: move.fenAfter,
      san: alternative.san,
      label: alternative.fullNotation.replace(/\s+/g, ""),
      description: alternative.quote,
      highlights: [alternative.san.replace(/[+#=QRBNx]/g, "").slice(-2)],
      arrows: undefined,
    })
  );

  return [
    {
      type: "text",
      original: "Absolutely the best move on the board!",
      text: "This is White's best move.",
    },
    {
      type: "preview",
      original:
        "The knight develops with a threat – attack on a pawn. This gains time as Black is not free to develop as he pleases. He must save the pawn before he does anything else, and this cuts down his choice of reply. The knight develops towards the centre, which increases the scope of his attack. The knight exerts pressure on two of the strategically important squares in the centre, e5 and d4.",
      text:
        "The knight develops with a threat, heads toward the center, and attacks the key squares e5 and d4. That gains time because Black has to defend the e5 pawn first.",
      newParagraph: true,
      preview: {
        mode: "single",
        items: [getPreviewItem(baseSegments, 3)],
      },
    },
    {
      type: "preview",
      original:
        "The knight comes into play early in the game, in compliance with the precept: develop knights before bishops! One reason for the cogency of this principle is that the knight takes shorter steps than the bishop. It takes longer for him to get to the fighting area. The bishop can sweep the length of the chessboard in one move (notice how the f1-bishop can reach all the way to a6). Where the knight takes a hop, skip and jump to get to b5, the bishop makes it in one leap.",
      text:
        "It also fits the usual opening rule: develop knights before bishops. Bishops can cross a long diagonal in one move, but knights need several jumps to reach the same kind of active square.",
      newParagraph: true,
      preview: {
        mode: "single",
        items: [getPreviewItem(baseSegments, 6)],
      },
    },
    {
      type: "text",
      original:
        "Another purpose in developing the knights first is that we are fairly sure where they belong in the opening. We know that they are most effective on certain squares. We are not always certain of the right spot for the bishop. We may want the bishop to command a long diagonal, or we may prefer to have it pin an enemy piece. So: bring out your knights before developing the bishops!",
      text:
        "Another reason is practical: we usually know the best opening squares for knights earlier than we know whether a bishop should take a long diagonal or aim for a pin.",
      newParagraph: true,
    },
    {
      type: "text",
      original:
        "At this point you will note that Black must defend his e-pawn before going about his business. There are several ways to protect the pawn. He must evaluate and choose from these possibilities. Let me hasten to assure you that a master does not waste valuable time on futile speculation. Instead, he makes use of a potent secret weapon – positional judgement.",
      text:
        "Black still has one urgent job: the e5 pawn must be defended. A strong player narrows the choices with positional judgment instead of trying to calculate every move from scratch.",
      newParagraph: true,
    },
    {
      type: "preview",
      original:
        "Here is what might go through his mind as he selects the right move: 2...f6; 2...Qf6; 2...Qe7; 2...Bd6; 2...d6; and 2...Nc6.",
      text:
        "Compare the main ways to defend e5. Keeping them in one stack makes it easier to see why five options are clumsy and why 2...Nc6 is the clean solution.",
      newParagraph: true,
      preview: {
        mode: "stack",
        items: alternativeItems,
      },
    },
  ];
}

function buildMove12WhiteSegments(baseSegments: AnnotationSegment[]): AnnotationSegment[] {
  const move = getHalfMove(game, 12, "white");
  if (!move) {
    throw new Error("Game 1 move 12 white is missing");
  }

  return [
    {
      type: "text",
      original:
        "Desperately hoping that Black will snatch up the pawn by 12...Nxe4, when there would follow 13 Nxe4 Qxe4 14 Re1, and the pin wins the queen.",
      text:
        "White is hoping Black grabs the e4 pawn, because then White has a tactical answer that wins the queen.",
    },
    {
      type: "preview",
      original:
        "12...Nxe4 13 Nxe4 Qxe4 14 Re1, and the pin wins the queen.",
      text:
        "That idea is concrete: if Black takes on e4, White can recapture, invite the queen onto e4, and then pin it with Re1.",
      newParagraph: true,
      preview: {
        mode: "stack",
        items: [
          getPreviewItem(baseSegments, 1),
          getPreviewItem(baseSegments, 3),
          getPreviewItem(baseSegments, 4),
          getPreviewItem(baseSegments, 5),
        ],
      },
    },
    {
      type: "text",
      original:
        "But Black is not interested in grabbing pawns. His positional superiority is great enough to justify looking for a combination that will conclusively force a win.",
      text:
        "Black ignores that bait. The attack is already strong enough that a forcing win should exist.",
      newParagraph: true,
    },
    {
      type: "preview",
      original:
        "His bishops exert terrific pressure on their respective diagonals (even though one bishop is still undeveloped!). Each of them attacks a pawn shielding the king. Black's queen is ready to swing over to the kingside, while the knight can leap in if more help is needed. Black controls the centre, a condition that, Capablanca says, is essential for a successful attack against the king.",
      text:
        "Both bishops are aimed at pawns near the king, the queen can swing across quickly, and the knight can join at once. This is exactly the kind of coordinated position that makes a kingside combination possible.",
      newParagraph: true,
      preview: {
        mode: "single",
        items: [getPreviewItem(baseSegments, 7)],
      },
    },
  ];
}

function buildMove18WhiteSegments(baseSegments: AnnotationSegment[]): AnnotationSegment[] {
  const position = getHalfMove(game, 17, "black");
  if (!position) {
    throw new Error("Game 1 move 17 black is missing");
  }

  return [
    {
      type: "text",
      original:
        "Black's threat was 18...Qh3+ 19 Nh2 Qxh2#. As 18 Rxf2 runs into 18...Nxf2#, there was no escape.",
      text: "White resigns. Black has too many mating ideas and there is no workable defense.",
    },
    {
      type: "preview",
      original: "Black's threat was 18...Qh3+ 19 Nh2 Qxh2#.",
      text:
        "From the current position, Black threatens to swing the queen to h3 and finish on h2. White cannot stop that attack and keep everything else covered.",
      newParagraph: true,
      preview: {
        mode: "single",
        items: [
          {
            id: "game-01-move-18w-threat",
            category: "tactical-motif",
            title: "Main threat on h2",
            description:
              "Black threatens ...Qh3+ and then ...Qxh2#. The bishop on f2 controls g1, so the king stays trapped in the corner.",
            fen: position.fenAfter,
            highlights: ["g3", "h3", "h2", "f2", "g1", "h1"],
            arrows: [
              { from: "g3", to: "h3" },
              { from: "h3", to: "h2" },
              { from: "f2", to: "g1" },
            ],
          },
        ],
      },
    },
    {
      type: "preview",
      original: "As 18 Rxf2 runs into 18...Nxf2#, there was no escape.",
      text:
        "Even the obvious try 18.Rxf2 fails at once. Black simply changes attacker and mates with the knight.",
      newParagraph: true,
      preview: {
        mode: "stack",
        items: [getPreviewItem(baseSegments, 5), getPreviewItem(baseSegments, 7)],
      },
    },
  ];
}

function main() {
  const canonical = adaptLegacyAnnotations(legacyAnnotations);

  const move2White = canonical.moves.find((move) => move.moveNumber === 2)?.white?.segments;
  const move12White = canonical.moves.find((move) => move.moveNumber === 12)?.white?.segments;
  const move18White = canonical.moves.find((move) => move.moveNumber === 18)?.white?.segments;

  if (!move2White || !move12White || !move18White) {
    throw new Error("Expected Game 1 canonical source segments were missing");
  }

  replaceHalfMoveSegments(canonical, 2, "white", buildMove2WhiteSegments(move2White));
  replaceHalfMoveSegments(canonical, 12, "white", buildMove12WhiteSegments(move12White));
  replaceHalfMoveSegments(canonical, 18, "white", buildMove18WhiteSegments(move18White));

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(canonical, null, 2));
  console.log(`Game 1 canonical annotation written to ${OUTPUT_PATH}`);
}

main();
