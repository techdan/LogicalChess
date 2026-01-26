import * as fs from "fs";
import * as path from "path";

const gamePath = path.join(__dirname, "../src/data/games/game-01.json");
const game = JSON.parse(fs.readFileSync(gamePath, "utf-8"));

// Move 1.e4 segments from Sonnet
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
    "modern": "Pieces in the center can move more freely and attack more squares.",
    "newParagraph": true
  },
  {
    "type": "clickable",
    "original": "A knight, for example, posted in the centre, reaches out in eight directions and attacks eight squares. Standing at the side of the board, its range of attack is limited to four squares. It is only half a knight!",
    "modern": "For example, a knight in the center can attack 8 squares. A knight at the edge can only attack 4 squares. It's only half as powerful!",
    "board": {
      "description": "Comparison: A knight in the center (e4) attacks 8 squares vs a knight at the edge (a4) attacking only 4 squares",
      "fen": "rnbqkbnr/pppppppp/8/8/N3N3/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1",
      "highlights": ["e4", "a4", "d6", "f6", "g5", "g3", "f2", "d2", "c6", "c3", "b2", "b6"],
      "arrows": [
        {"from": "e4", "to": "d6"},
        {"from": "e4", "to": "f6"},
        {"from": "e4", "to": "g5"},
        {"from": "e4", "to": "g3"},
        {"from": "e4", "to": "f2"},
        {"from": "e4", "to": "d2"},
        {"from": "e4", "to": "c3"},
        {"from": "e4", "to": "c5"},
        {"from": "a4", "to": "b6"},
        {"from": "a4", "to": "c5"},
        {"from": "a4", "to": "c3"},
        {"from": "a4", "to": "b2"}
      ]
    },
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

// Move 1...e5 segments from Sonnet
const move1e5Segments = [
  {
    "type": "text",
    "original": "Very good! Black insists on a fair share of the centre. He fixes a pawn firmly there and liberates two of his pieces.",
    "modern": "Great move! Black also puts a pawn in the center. This pawn controls important squares and lets two of Black's pieces move out.",
    "newParagraph": false
  }
];

// Move 2.Nf3 segments from Sonnet - need to continue from the JSON output

const move2Nf3Segments = [
  {
    "type": "text",
    "original": "Absolutely the best move on the board! The knight develops with a threat – attack on a pawn. This gains time as Black is not free to develop as he pleases. *He must save the pawn before he does anything else,* and this cuts down his choice of reply. The knight develops *towards the centre,* which increases the scope of his attack. The knight exerts pressure on two of the strategically important squares in the centre, ",
    "modern": "This is the best move! The knight develops while threatening Black's e5 pawn. This forces Black to respond, limiting his options. The knight moves toward the center, where it's most powerful. From f3, the knight attacks two critical central squares, "
  },
  {
    "type": "clickable",
    "original": "e5 and d4",
    "modern": "e5 and d4",
    "board": {
      "description": "Knight on f3 controls the central squares e5 and d4",
      "fen": "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
      "highlights": ["f3", "e5", "d4"],
      "arrows": [
        { "from": "f3", "to": "e5" },
        { "from": "f3", "to": "d4" }
      ]
    }
  },
  {
    "type": "text",
    "original": ".",
    "modern": "."
  },
  {
    "type": "text",
    "original": "The knight comes into play early in the game, in compliance with the precept: *develop knights before bishops!* One reason for the cogency of this principle is that the knight takes shorter steps than the bishop. It takes longer for him to get to the fighting area. The bishop can sweep the length of the chessboard in one move (notice how ",
    "modern": "The knight develops early, following the principle: *develop knights before bishops!* Knights move slowly, taking several hops to reach good squares. Bishops are faster – they can cross the entire board in one move. For example, ",
    "newParagraph": true
  },
  {
    "type": "clickable",
    "original": "the f1-bishop can reach all the way to a6",
    "modern": "White's f1-bishop can reach a6 in one leap",
    "board": {
      "description": "The f1-bishop's long diagonal reach to a6",
      "fen": "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
      "highlights": ["f1", "a6", "e2", "d3", "c4", "b5"],
      "arrows": [
        { "from": "f1", "to": "a6" }
      ]
    }
  },
  {
    "type": "text",
    "original": "). Where the knight takes a hop, skip and jump to get to b5, the bishop makes it in one leap.",
    "modern": ". While the knight needs multiple turns to reach b5, the bishop gets there instantly."
  },
  {
    "type": "text",
    "original": "Another purpose in developing the knights first is that we are fairly sure where they belong in the opening. We know that they are most effective on certain squares. We are not always certain of the right spot for the bishop. We may want the bishop to command a long diagonal, or we may prefer to have it pin an enemy piece. So: *bring out your knights before developing the bishops!*",
    "modern": "We also develop knights first because we know exactly where they belong – certain squares are always best for knights. Bishops are trickier – sometimes we want them on long diagonals, other times pinning enemy pieces. So remember: *bring out your knights before developing the bishops!*",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "At this point you will note that Black must defend his e-pawn before going about his business. There are several ways to protect the pawn. He must evaluate and choose from these possibilities: 2...f6; 2...Q f6; 2...Q e7; 2...B d6; 2...d6; and 2...N c6.",
    "modern": "Now Black must defend the e5 pawn before doing anything else. Black has six possible defenses: 2...f6, 2...Qf6, 2...Qe7, 2...Bd6, 2...d6, and 2...Nc6.",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "How does Black decide on the right move? Must he analyse countless combinations and try to visualize every sort of attack and defence for the next ten or fifteen moves? Let me hasten to assure you that a master does not waste valuable time on futile speculation. Instead, he makes use of a potent secret weapon – positional judgement. Applying it enables him to eliminate from consideration inferior moves, to which the average player devotes much thought. He hardly glances at moves that are obviously violations of principle!",
    "modern": "How does Black choose? Must he calculate ten or fifteen moves ahead? No! Masters use positional judgment as their secret weapon. They quickly eliminate moves that violate chess principles, while average players waste time analyzing these bad moves.",
    "newParagraph": true
  },
  {
    "type": "text",
    "original": "Here is what might go through his mind as he selects the right move: ",
    "modern": "Here's how Black might think through each option: ",
    "newParagraph": true
  },
  {
    "type": "clickable",
    "original": "2...f6: \"Terrible! My f-pawn occupies a square that should be reserved for the knight and it also blocks the queen's path along the diagonal. And I've moved a pawn when I should be developing pieces.\"",
    "modern": "2...f6: \"Terrible! The f-pawn blocks the knight's best square and stops the queen from moving on the diagonal. I'm moving pawns instead of developing pieces.\"",
    "board": {
      "description": "After 2...f6 - blocks knight development and queen diagonal",
      "fen": "rnbqkbnr/pppp2pp/5p2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
      "highlights": ["f6", "f8", "d8"]
    }
  },
  {
    "type": "text",
    "original": " ",
    "modern": " "
  },
  {
    "type": "clickable",
    "original": "2...Q f6: \"Bad, since my knight belongs at f6, not the queen. Also, I'm wasting the power of my strongest piece to defend a pawn.\"",
    "modern": "2...Qf6: \"Bad! The knight should go to f6, not the queen. I'm wasting my most powerful piece just to defend a pawn.\"",
    "board": {
      "description": "After 2...Qf6 - queen blocks knight's best square",
      "fen": "rnb1kbnr/pppp1ppp/5q2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 1 3",
      "highlights": ["f6", "e5"]
    }
  },
  {
    "type": "text",
    "original": " ",
    "modern": " "
  },
  {
    "type": "clickable",
    "original": "2...Q e7 *:* \"This shuts the f8-bishop in, while my queen is doing a job which a lesser piece could handle.\"",
    "modern": "2...Qe7: \"This traps my f8-bishop, and the queen is doing a job any piece could do.\"",
    "board": {
      "description": "After 2...Qe7 - blocks the f8-bishop",
      "fen": "rnb1kbnr/ppppqppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 1 3",
      "highlights": ["e7", "f8"]
    }
  },
  {
    "type": "text",
    "original": " ",
    "modern": " "
  },
  {
    "type": "clickable",
    "original": "2...B d6: \"I've developed a piece, but the d-pawn is obstructed, and my c8-bishop may be buried alive.\"",
    "modern": "2...Bd6: \"I developed a piece, but now the d-pawn is blocked and my c8-bishop might get trapped.\"",
    "board": {
      "description": "After 2...Bd6 - blocks d-pawn and c8-bishop",
      "fen": "rnbqk1nr/pppp1ppp/3b4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 1 3",
      "highlights": ["d6", "d7", "c8"]
    }
  },
  {
    "type": "text",
    "original": " ",
    "modern": " "
  },
  {
    "type": "clickable",
    "original": "2...d6: \"Not bad, since it gives the c8-bishop an outlet. But wait – it limits the range of the f8-bishop, and again I've moved a pawn when I should be putting pieces to work.\"",
    "modern": "2...d6: \"Not terrible – it opens a path for the c8-bishop. But wait, it limits the f8-bishop, and I'm moving pawns instead of developing pieces.\"",
    "board": {
      "description": "After 2...d6 - opens c8-bishop but limits f8-bishop",
      "fen": "rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
      "highlights": ["d6", "c8", "f8"]
    }
  },
  {
    "type": "text",
    "original": " ",
    "modern": " "
  },
  {
    "type": "clickable",
    "original": "2...N c6: \"Eureka! This *must* be best, as I have developed a piece to its most suitable square and protected the e-pawn at the same time.\"",
    "modern": "2...Nc6: \"Eureka! This is best – I develop a piece to its ideal square AND defend the e5 pawn at the same time.\"",
    "board": {
      "description": "After 2...Nc6 - best move, develops piece and defends e5",
      "fen": "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 1 3",
      "highlights": ["c6", "e5"],
      "arrows": [
        { "from": "c6", "to": "e5" }
      ]
    }
  }
];

// Update the game data
game.moves[0].white.explanation.annotated.segments = move1eSegments;
game.moves[0].black.explanation.annotated.segments = move1e5Segments;
game.moves[1].white.explanation.annotated.segments = move2Nf3Segments;

// Save updated game data
fs.writeFileSync(gamePath, JSON.stringify(game, null, 2));
console.log("Updated moves 1.e4, 1...e5, and 2.Nf3 with Sonnet-generated clickable segments!");
console.log("\nKey improvements:");
console.log("- Move 1.e4: Knight center vs edge comparison is now clickable");
console.log("- Move 1...e5: No unnecessary clickable links (correct!)");
console.log("- Move 2.Nf3: All 6 alternative moves are clickable with full quotes");
