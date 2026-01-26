import * as fs from "fs";
import * as path from "path";

const gamePath = path.join(__dirname, "../src/data/games/game-01.json");
const game = JSON.parse(fs.readFileSync(gamePath, "utf-8"));

// Move 1.e4 segments from Haiku
const move1eSegments = [
  {
    "type": "text",
    "original": "This is an excellent opening move. White anchors a pawn in the centre of the board and opens lines for his queen and a bishop. His next move, if he is allowed, will be ",
    "modern": "This is a great first move. White puts a pawn in the middle of the board and opens paths for his queen and bishop. His next move will probably be ",
    "newParagraph": false
  },
  {
    "type": "clickable",
    "original": "2 d4",
    "modern": "moving the d-pawn forward two squares",
    "board": {
      "description": "White's setup after e4 and d4",
      "fen": "rnbqkbnr/pppppppp/8/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq d3 0 2",
      "highlights": [
        "e4",
        "d4"
      ],
      "arrows": []
    },
    "newParagraph": false
  },
  {
    "type": "text",
    "original": ". The two pawns will then control four squares on the fifth rank, ",
    "modern": ". These two pawns will control four important squares on the fifth rank: ",
    "newParagraph": false
  },
  {
    "type": "clickable",
    "original": "c5, d5, e5 and f5",
    "modern": "c5, d5, e5 and f5",
    "board": {
      "description": "Four central squares controlled by e4 and d4 pawns",
      "fen": "rnbqkbnr/pppppppp/8/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2",
      "highlights": [
        "c5",
        "d5",
        "e5",
        "f5"
      ],
      "arrows": []
    },
    "newParagraph": false
  },
  {
    "type": "text",
    "original": ", and prevent Black from placing any of his pieces on those important squares.",
    "modern": ", which stops Black from placing his pieces there.",
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "How shall Black reply to White's first move? He must not waste time considering meaningless moves, such as ",
    "modern": "How should Black respond? Black shouldn't waste time with pointless moves like ",
    "newParagraph": true
  },
  {
    "type": "clickable",
    "original": "l ...h6 or l ...a6",
    "modern": "h6 or a6",
    "board": {
      "description": "Meaningless moves that don't develop pieces or control the center",
      "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      "highlights": [
        "h6",
        "a6"
      ],
      "arrows": []
    },
    "newParagraph": false
  },
  {
    "type": "text",
    "original": ". These and other aimless moves do nothing toward developing the pieces, nor do they interfere with White's threat to monopolize the centre.",
    "modern": ". These moves don't help develop pieces or fight for the center.",
    "newParagraph": false
  },
  {
    "type": "text",
    "original": "*Black must fight for an equal share of the good squares. Black must dispute possession of the centre.*",
    "modern": "*Black must fight for control of the center squares - don't let White have them all!*",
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
    "original": "Pieces placed in the centre enjoy the greatest freedom of action and have the widest scope for their attacking powers. A knight, for example, posted in the centre, reaches out in eight directions and attacks eight squares. Standing at the side of the board, its range of attack is limited to four squares. It is only half a knight!",
    "modern": "Pieces in the center can move and attack in more directions. A knight in the middle can attack 8 squares, but on the side it can only attack 4. The center gives pieces much more power!",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "Occupation of the centre means control of the most valuable territory. It leaves less room for the enemy's pieces, and makes defence difficult, as his pieces tend to get in each other's way.",
    "modern": "Controlling the center gives you the best territory. It leaves your opponent less space and makes it hard for their pieces to work together.",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "Occupation of the centre, or control of it from a distance, sets up a barrier that divides the opponent's forces and prevents them from cooperating harmoniously. Resistance by an army thus disunited is usually not very effective.",
    "modern": "When you control the center, you split your opponent's army in two. When pieces can't work together, they're much weaker.",
    "newParagraph": true
  }
];

// Move 1...e5 segments from Haiku
const move1e5Segments = [
  {
    "type": "text",
    "original": "Very good! Black insists on a fair share of the",
    "modern": "Excellent! Black insists on a fair share of the",
    "newParagraph": false
  },
  {
    "type": "clickable",
    "original": "centre",
    "modern": "center",
    "board": {
      "description": "Black's pawn on e5 fights for central control",
      "fen": "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      "highlights": ["e4", "e5"],
      "arrows": []
    }
  },
  {
    "type": "text",
    "original": ". He fixes a pawn firmly there and liberates two of his pieces.",
    "modern": ". He places a pawn firmly in the center and frees up two of his pieces.",
    "newParagraph": false
  }
];

// Update the game data
game.moves[0].white.explanation.annotated.segments = move1eSegments;
game.moves[0].black.explanation.annotated.segments = move1e5Segments;

// Save updated game data
fs.writeFileSync(gamePath, JSON.stringify(game, null, 2));
console.log("Updated moves 1.e4 and 1...e5 with LLM-generated clickable segments!");
