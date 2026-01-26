import * as fs from "fs";
import * as path from "path";

const gamePath = path.join(__dirname, "../src/data/games/game-01.json");
const game = JSON.parse(fs.readFileSync(gamePath, "utf-8"));

// Improved move 1.e4 segments with SPLIT knight comparison
const move1eSegments = [
  {
    "type": "text",
    "original": "This is an excellent opening move.",
    "modern": "This is a great first move.",
    "newParagraph": false
  },
  {
    "type": "clickable",
    "original": "White anchors a pawn in the centre of the board and opens lines for his queen and a bishop.",
    "modern": "White puts a pawn in the middle of the board and opens paths for his queen and bishop to move.",
    "board": {
      "description": "The e4 pawn controls the center and opens diagonals for the queen and bishop",
      "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      "highlights": ["e4", "d1", "f1"],
      "arrows": [
        {"from": "d1", "to": "h5"},
        {"from": "f1", "to": "c4"}
      ]
    },
    "newParagraph": false
  },
  {
    "type": "clickable",
    "original": "His next move, if he is allowed, will be 2 d4.",
    "modern": "White's next move will be to push the d-pawn forward two squares.",
    "board": {
      "description": "After d4, White's two pawns control key central squares",
      "fen": "rnbqkbnr/pppppppp/8/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2",
      "highlights": ["d4", "e4"],
      "arrows": []
    },
    "newParagraph": false
  },
  {
    "type": "clickable",
    "original": "The two pawns will then control four squares on the fifth rank, c5, d5, e5 and f5, and prevent Black from placing any of his pieces on those important squares.",
    "modern": "These two pawns will control four squares (c5, d5, e5, and f5) and stop Black from putting pieces on these important squares.",
    "board": {
      "description": "The two pawns control four critical squares on the fifth rank",
      "fen": "rnbqkbnr/pppppppp/8/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2",
      "highlights": ["c5", "d5", "e5", "f5", "d4", "e4"],
      "arrows": [
        {"from": "d4", "to": "c5"},
        {"from": "d4", "to": "e5"},
        {"from": "e4", "to": "d5"},
        {"from": "e4", "to": "f5"}
      ]
    },
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "How shall Black reply to White's first move?",
    "modern": "How should Black answer White's first move?",
    "newParagraph": true
  },
  {
    "type": "clickable",
    "original": "He must not waste time considering meaningless moves, such as l ...h6 or l ...a6.",
    "modern": "Black should not waste time on useless moves like h6 or a6.",
    "board": {
      "description": "Moves like h6 and a6 don't help develop pieces or fight for the center",
      "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      "highlights": ["h6", "a6"],
      "arrows": [
        {"from": "h7", "to": "h6"},
        {"from": "a7", "to": "a6"}
      ]
    },
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "These and other aimless moves do nothing toward developing the pieces, nor do they interfere with White's threat to monopolize the centre.",
    "modern": "These moves don't help get Black's pieces out and don't stop White from taking over the middle of the board.",
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "*Black must fight for an equal share of the good squares. Black must dispute possession of the centre.*",
    "modern": "*Black must fight for control of the important center squares.*",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "Why all this stress on the centre? Why is it so important?",
    "modern": "Why is the center so important?",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "Pieces placed in the centre enjoy the greatest freedom of action and have the widest scope for their attacking powers.",
    "modern": "Pieces in the center have the most freedom and the most attacking power.",
    "newParagraph": true
  },
  {
    "type": "clickable",
    "original": "A knight, for example, posted in the centre, reaches out in eight directions and attacks eight squares.",
    "modern": "A knight in the center hits eight squares.",
    "board": {
      "description": "A knight in the center has 8 moves",
      "fen": "4k3/8/8/8/3N4/8/8/4K3 w - - 0 1",
      "highlights": [
        "d4",
        "b5",
        "b3",
        "c6",
        "c2",
        "e6",
        "e2",
        "f5",
        "f3"
      ],
      "arrows": []
    },
    "newParagraph": false
  },
  {
    "type": "clickable",
    "original": "Standing at the side of the board, its range of attack is limited to four squares.",
    "modern": "On the side of the board, the knight hits only four squares.",
    "board": {
      "description": "A knight on the edge has only 4 moves",
      "fen": "4k3/8/8/8/N7/8/8/4K3 w - - 0 1",
      "highlights": [
        "a4",
        "b6",
        "c5",
        "c3",
        "b2"
      ],
      "arrows": []
    },
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "It is only half a knight!",
    "modern": "It is like half a knight!",
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "Occupation of the centre means control of the most valuable territory.",
    "modern": "Controlling the center means controlling the most valuable part of the board.",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "It leaves less room for the enemy's pieces, and makes defence difficult, as his pieces tend to get in each other's way.",
    "modern": "It gives the opponent less room to move, and makes it hard for their pieces to work together because they get crowded.",
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "Occupation of the centre, or control of it from a distance, sets up a barrier that divides the opponent's forces and prevents them from cooperating harmoniously.",
    "modern": "Controlling the center creates a wall that splits the opponent's pieces apart and stops them from working together.",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "Resistance by an army thus disunited is usually not very effective.",
    "modern": "An army that is split apart cannot defend well.",
    "newParagraph": false
  }
];

// Update the game data
game.moves[0].white.explanation.annotated.segments = move1eSegments;

// Save updated game data
fs.writeFileSync(gamePath, JSON.stringify(game, null, 2));
console.log("✓ Updated move 1.e4 with SPLIT knight comparison!");
console.log("  - Knight in center (d4): separate clickable with 8 squares");
console.log("  - Knight on edge (a4): separate clickable with 4 squares");
console.log("  - Much cleaner than showing both on one board!");
