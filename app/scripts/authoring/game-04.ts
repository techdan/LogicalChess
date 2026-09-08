import type { GameDraft } from '../lib/authoring';

export default {
  sourceHash: 'acfb0f90421c9dd710701499c4292d04ee6f7db96a2e68ce0d373a3eb287205b',
  halves: {
    '1w': [
      'In 1891, familiar beginnings were trusted in many activities:',
      'Stories began, “Once upon a time.”',
      'Tic-tac-toe players chose the centre square.',
      'Checkers experts opened with 11–15.',
      'Chess masters began with 1 e4 (Pawn to e4).',
      'Even after much research, these remained sound ways to begin.',
    ],
    '1b': ['Black opens paths for his queen and king’s bishop while matching White’s presence in the centre.'],
    '2w': [
      'This pawn offer invites Black to give up his central foothold.',
      { text: 'If Black accepts with ...exf4 (Pawn takes f4), White can play Nf3 (Knight to f3) and then aim for d4 (Pawn to d4), building a strong pawn centre. Opening the f-file also creates a route for attacking f7, a vulnerable point whether Black’s king stays in the centre or castles.', show: [
        { line: 'exf4 Nf3', captions: ['Black accepts the gambit and takes his e-pawn away from the centre.', 'White develops a knight and prepares to build a broad pawn centre.'] },
        { title: 'Build the centre and attack f7', description: 'After the stated capture and development, White plans d4 and pressure along the f-file. Black’s intervening reply is not specified.', category: 'plan', at: { kind: 'line', ply: 3, moves: ['exf4', 'Nf3'] }, highlights: ['e4', 'd4', 'f7'], arrows: [['d2', 'd4'], ['f1', 'f7']] },
      ] },
    ],
    '2b': [
      'Chernev considers this one of the safest ways to decline the King’s Gambit:',
      { text: '1) The bishop points toward the centre along an active diagonal.', show: { title: 'An active bishop diagonal', description: 'The bishop on c5 influences d4 and the diagonal toward White’s kingside.', category: 'piece-action', highlights: ['c5', 'd4', 'g1'], arrows: [['c5', 'd4'], ['c5', 'g1']] } },
      { text: '2) Bishop and pawn both attack d4, making an immediate d4 (Pawn to d4) unattractive for White.', show: { title: 'Two attacks on d4', description: 'Both the c5-bishop and e5-pawn control d4.', category: 'piece-action', highlights: ['d4'], arrows: [['c5', 'd4'], ['e5', 'd4']] } },
      { text: '3) The bishop also watches g1. White cannot castle there while that square is attacked.', show: { title: 'The bishop watches the castling square', description: 'The c5–g1 diagonal reaches the square White’s king would occupy after kingside castling.', category: 'geometric-line', highlights: ['c5', 'g1'], arrows: [['c5', 'g1']] } },
    ],
    '3w': [
      { text: 'Grabbing the pawn with 3 fxe5 (Pawn takes e5) would allow 3...Qh4+ (Queen to h4, check). After 4 g3 (Pawn to g3), 4...Qxe4+ (Queen takes e4, check) attacks the king and the rook on h1, winning the rook. The alternative 4 Ke2 (King to e2) is even worse: 4...Qxe4# is checkmate.', show: [
        { at: 4, label: '4 g3 defense', line: 'fxe5 Qh4+ g3 Qxe4+', captions: ['The capture opens the queen’s checking diagonal.', 'The queen checks along h4–e1.', 'White blocks the check with a pawn.', 'The queen checks again and attacks the undefended h1-rook.'] },
        { at: 4, label: '4 Ke2 defense', prefix: 'fxe5 Qh4+', line: 'Ke2 Qxe4#', captions: ['Moving the king to e2 exposes it to a mating attack.', 'The queen captures with checkmate.'] },
      ] },
      { text: 'The more energetic development was 3 Nf3 (Knight to f3). Blackburne instead played Nc3 (Knight to c3), hoping to tempt Black into 3...Bxg1 (Bishop takes g1) 4 Rxg1 (Rook takes g1) Qh4+ (Queen to h4, check) 5 g3 (Pawn to g3) Qxh2 (Queen takes h2). Then 6 Rg2 (Rook to g2), followed by fxe5 (Pawn takes e5), would give White a strong position.', show: [
        { at: 4, line: 'Nf3', captions: ['This develops a kingside piece and guards against the queen check on h4.'] },
        { line: 'Bxg1 Rxg1 Qh4+ g3 Qxh2 Rg2', captions: ['Black gives up his active bishop for the undeveloped knight.', 'White recaptures and activates the rook.', 'The queen checks on the exposed diagonal.', 'White blocks the check.', 'Black takes another pawn, bringing the queen far from home.', 'The rook attacks the queen with tempo.'] },
        { title: 'White’s next central capture', description: 'After Rg2 drives at the queen, White intends fxe5. The book does not specify Black’s queen retreat.', category: 'plan', at: { kind: 'line', ply: 5, moves: ['Bxg1', 'Rxg1', 'Qh4+', 'g3', 'Qxh2', 'Rg2'] }, arrows: [['f4', 'e5']] },
      ] },
    ],
    '3b': [
      'Black sensibly declines the tempting but questionable invitation.',
      { text: 'He develops another piece toward the centre. The knight protects e5 and adds pressure on d4.', show: { title: 'The knight helps in the centre', description: 'From c6, the knight defends the e5-pawn and controls d4.', category: 'piece-action', arrows: [['c6', 'e5'], ['c6', 'd4']] } },
    ],
    '4w': [
      { text: 'Could White have won material with 4 fxe5 (Pawn takes e5) Nxe5 (Knight takes e5) 5 d4 (Pawn to d4), forking knight and bishop? Black need not cooperate: 4...d6 (Pawn to d6) offers a pawn in return for easy development.', show: [
        { at: 6, label: 'If Black recaptures with ...Nxe5', line: 'fxe5 Nxe5 d4', captions: ['White tests whether Black will recapture.', 'This recapture places the knight beside the bishop’s vulnerable diagonal.', 'The pawn forks the knight on e5 and bishop on c5.'] },
        { at: 6, label: 'The stronger ...d6 response', line: 'fxe5 d6', captions: ['White captures the central pawn.', 'Black instead opens the c8-bishop’s diagonal and seeks active development for the pawn.'] },
      ] },
      { text: 'Nf3 (Knight to f3) prevents the troublesome queen check on h4 and renews the threat against the e5-pawn.', show: { title: 'Development with two purposes', description: 'The f3-knight controls h4 and attacks e5.', category: 'piece-action', arrows: [['f3', 'h4'], ['f3', 'e5']] } },
    ],
    '4b': [
      'This capture has at least four strategic drawbacks:',
      '1) Black moves a pawn instead of developing a piece. The opening priority is to bring the pieces off the back rank and into useful play.',
      '2) He gives up his central foothold and the freedom it provided.',
      '3) He spends time taking a pawn that he cannot keep.',
      { text: '4) White can now seize the centre with d4 (Pawn to d4), attacking the bishop and making Black spend another move retreating it.', show: { title: 'White can advance with tempo', description: 'The intended d4 gains central space while attacking the bishop on c5.', category: 'plan', arrows: [['d2', 'd4'], ['d4', 'c5']] } },
      'Tarrasch judged this kind of strategic mistake more harshly than a simple oversight such as leaving a piece available for capture.',
      { text: 'A better choice was 4...d6 (Pawn to d6): it holds the centre together and opens a path for the c8-bishop.', show: { at: 7, line: 'd6', captions: ['The pawn supports e5 while freeing the queen’s bishop.'] } },
    ],
    '5w': [
      { text: 'This is the natural central break. The pawn occupies d4, controls c5 and e5, drives the bishop away, and clears the c1-bishop’s diagonal toward Black’s f4-pawn.', show: { title: 'One pawn move, several gains', description: 'The d4-pawn attacks the bishop, while moving off d2 opens the bishop’s route to f4.', category: 'piece-action', highlights: ['d4', 'e5'], arrows: [['d4', 'c5'], ['c1', 'f4']] } },
    ],
    '5b': [
      { text: 'Retreating with 5...Be7 (Bishop to e7) would have been sounder. On e7 the bishop would be well placed for defence.', show: { at: 9, line: 'Be7', captions: ['The bishop returns to a useful defensive post near its king.'] } },
    ],
    '6w': ['White recovers the pawn and develops his bishop in one move. Combining these jobs saves a tempo—a move’s worth of time.'],
    '6b': [{ text: 'Black challenges White’s central e-pawn and opens more room for his queenside pieces.', show: { title: 'A central counterattack', description: 'The d5-pawn attacks e4; leaving d7 also opens the c8-bishop’s diagonal.', category: 'piece-action', arrows: [['d5', 'e4'], ['c8', 'e6']] } }],
    '7w': [
      'Every pawn move brings gains and drawbacks. Tarrasch’s point was that advancing a pawn also loosens the position it leaves behind.',
      { text: 'Here the pawn takes e5 away from White’s own pieces. A white knight could otherwise use that central square very effectively.', show: { title: 'A pawn occupies a potential knight post', description: 'White’s pawn now occupies e5, so a knight cannot use that square while the pawn remains there.', category: 'weakness-map', highlights: ['e5', 'f3'] } },
      { text: 'In return, the pawn cramps Black’s position. In particular, it controls f6, denying Black’s kingside knight its natural developing square.', show: { title: 'The pawn restricts Black’s knight', description: 'The e5-pawn controls f6, making ...Nf6 unattractive.', category: 'piece-action', arrows: [['e5', 'f6']], highlights: ['g8'] } },
    ],
    '7b': [
      { text: 'Black likes the idea of giving White doubled pawns. But the c3-knight was pinned to its king and could not move anyway. Exchanging it releases useful pressure.', show: { title: 'The pin before the exchange', description: 'Before Black captures, the b4-bishop pins the c3-knight against the king on e1.', category: 'tactical-motif', at: 13, highlights: ['b4', 'c3', 'e1'], arrows: [['b4', 'c3']] } },
      { text: 'Developing a fresh piece with 7...Bf5 (Bishop to f5) would have been better.', show: { at: 13, line: 'Bf5', captions: ['Black adds a developed piece while keeping the pin on c3.'] } },
    ],
    '8w': [
      { text: 'White accepts doubled c-pawns, but the drawback is small: c4 (Pawn to c4) can challenge d5 and bring an exchange that separates them. In return White has both bishops and a half-open b-file for his rook—no white pawn blocks it.', show: { title: 'Compensation for doubled pawns', description: 'White can challenge d5 with c4. White also has the bishop pair and a useful rook file.', category: 'plan', highlights: ['c2', 'c3', 'f1', 'f4'], arrows: [['c3', 'c4'], ['a1', 'b1'], ['b1', 'b7']] } },
    ],
    '8b': [
      { text: 'The bishop would be more effective on f5. From there it would challenge d3, so White could develop his bishop there only by allowing an exchange of bishops.', show: { at: 15, line: 'Bf5', captions: ['From f5 the bishop watches d3 and contests White’s intended developing square.'] } },
      'Good development means choosing squares where your pieces do the most work. Restricting your opponent’s best squares adds to the advantage.',
      'Fight for control of the important squares.',
    ],
    '9w': [{ text: 'The bishop takes an excellent post, reaching toward both wings and ready to join play on either side.', show: { title: 'A bishop active on both wings', description: 'From d3 the bishop reaches toward h7 on the kingside and b5 on the queenside.', category: 'geometric-line', arrows: [['d3', 'h7'], ['d3', 'b5']] } }],
    '9b': [
      { text: 'Black apparently wants to discourage 10 Ng5 (Knight to g5) or 10 Bg5 (Bishop to g5).', show: { title: 'What ...h6 discourages', description: 'The h6-pawn controls g5, the square either white minor piece might use.', category: 'piece-action', arrows: [['h6', 'g5']], highlights: ['f3', 'f4'] } },
      'White is concentrating on completing development and has no intention of making either move.',
      { text: 'Chernev recommends ...h6 (or h3 for White) when it supports a pawn attack, especially a later g-pawn advance. As a purely defensive move, it can loosen the pawn shield and leave the advanced pawn as a target—particularly after kingside castling. It also spends a tempo without freeing or developing a piece.', show: { title: 'A useful support—or an attack target', description: 'The h6-pawn could support ...g5, but it also gives White a target in the future castled king’s pawn shield.', category: 'plan', highlights: ['h6', 'g7', 'g8'], arrows: [['g7', 'g5']] } },
    ],
    '10w': [{ text: 'Castling shelters the king and brings the rook to the half-open f-file, which has no white pawn. The knight and bishop currently block that file, but unlike pawns they can quickly move aside.', show: { title: 'Prepare to use the half-open f-file', description: 'The rook has reached f1. White’s bishop and knight must move before it can act along the file.', category: 'plan', highlights: ['f1', 'f3', 'f4', 'f7'], arrows: [['f1', 'f7']] } }],
    '10b': ['The knight is not especially well placed on e7, but it needs to enter the game somehow. Even this limited development is much better than leaving it idle on g8.'],
    '11w': [
      'An experienced player recognizes this rook move quickly, while a less experienced player may overlook it entirely.',
      'The rook attacks a pawn that seems easy to defend. Why spend time here instead of launching a kingside attack?',
      { text: 'Because open and half-open files are opportunities: occupy them with a rook or queen before they disappear. Build the position first—give your pieces freedom, control more space, restrict the enemy pieces, and create weaknesses. These improvements prepare a combination. When the position is ready, the attacking opportunity often becomes clear.', show: { title: 'Use the half-open file to create pressure', description: 'The rook puts pressure on b7. Black’s response to this pressure may create a weakness elsewhere in his position.', category: 'piece-action', arrows: [['b1', 'b7']], highlights: ['b7'] } },
    ],
    '11b': [
      'This reply also reveals the difference between superficial play and careful positional judgment.',
      { text: 'Advancing b7 seems an easy way to protect the pawn and shut out the rook. A strong player would first consider keeping the pawn structure intact with 11...Rb8 (Rook to b8) or 11...Qc8 (Queen to c8).', show: [
        { at: 21, line: 'Rb8', captions: ['The rook protects b7 without moving the pawn.'] },
        { at: 21, line: 'Qc8', captions: ['The queen protects b7 while preserving the queenside pawn formation.'] },
      ] },
      { text: 'The advance weakens Black’s light squares and, crucially, removes the b-pawn’s support from the knight on c6. White will exploit that loose knight during an attack on the king on the opposite wing.', show: { title: 'The b-pawn no longer protects c6', description: 'On b7 the pawn defended c6. From b6 it controls a5 and c5, leaving the c6-knight without that pawn support.', category: 'weakness-map', highlights: ['b6', 'c6', 'a6', 'b7'] } },
    ],
    '12w': [
      { text: 'The queen leaves the back rank so the rooks can coordinate. They may later double on an open file or work together in another way.', show: { title: 'The rooks are connected', description: 'With the queen off d1, the rooks on b1 and f1 can support one another along the first rank.', category: 'piece-action', arrows: [['b1', 'f1']] } },
      'An opponent who chooses only plausible-looking replies may miss the queen move’s deeper purpose.',
      'Even quiet, simple-looking positions require thought; do not play automatically.',
    ],
    '12b': [
      'Black castles directly into the coming attack.',
      'Before making this natural-looking move, Black should have considered how to exploit White’s doubled c-pawns.',
      { text: 'One idea was 12...Na5 (Knight to a5), planning ...Nc4 (Knight to c4). On c4 the knight would blockade the doubled pawn and obstruct White’s pieces. White could exchange a valuable bishop for it, but that would leave White with the worse pawn structure. Black could then establish a piece on d5, where no white pawn could drive it away.', show: [
        { at: 23, line: 'Na5', captions: ['The knight heads toward c4 to restrain White’s doubled pawns.'] },
        { title: 'Blockade c4, then exploit d5', description: 'Black intends ...Nc4. Exchanging a bishop for that knight would alter the pawn structure and make d5 a lasting piece outpost; White’s intervening moves are not specified.', category: 'plan', at: { kind: 'line', ply: 23, moves: ['Na5'] }, highlights: ['c3', 'c4', 'd5'], arrows: [['a5', 'c4']] },
      ] },
    ],
    '13w': [
      'Blackburne recognizes the sacrifice immediately and captures the h-pawn.',
      'For his bishop, White will get two pawns right away and tear apart the king’s pawn shield. The attack will bring further benefits.',
    ],
    '13b': ['Black accepts the bishop; declining it would leave him a pawn down without positional compensation.'],
    '14w': [
      'What has White received for the sacrificed bishop?',
      '1) Two pawns as immediate material compensation.',
      { text: '2) An active queen deep in Black’s position, already threatening Qh7# (Queen to h7, checkmate).', show: { title: 'The queen threatens mate on h7', description: 'The queen can move to h7, supported by the bishop on d3.', category: 'plan', arrows: [['h6', 'h7'], ['d3', 'h7']] } },
      { text: '3) Black’s king has lost the g- and h-pawns that sheltered it.', show: { title: 'The king’s pawn shield is gone', description: 'The g- and h-pawns have disappeared, leaving the king exposed to White’s queen and supporting pieces.', category: 'weakness-map', highlights: ['g8', 'g7', 'h7'] } },
      { text: '4) Ng5 (Knight to g5) will bring another attacker close to the king.', show: { title: 'Bring in the knight', description: 'The intended Ng5 adds control of h7 and f7.', category: 'plan', arrows: [['f3', 'g5'], ['g5', 'h7']] } },
      { text: '5) If needed, White can follow Ng5 (Knight to g5) with Rf3 (Rook to f3) and Rg3 (Rook to g3), bringing the rook into the attack.', show: { title: 'A rook lift can add another attacker', description: 'After the knight leaves f3, White plans to lift the rook through f3 to g3. The timing depends on how Black responds.', category: 'plan', arrows: [['f3', 'g5'], ['f1', 'f3'], ['f3', 'g3']] } },
    ],
    '14b': [
      'Could Black have defended another way?',
      { text: '1) 14...Nf5 (Knight to f5) blocks the bishop’s diagonal, but 15 Bxf5 (Bishop takes f5) Bxf5 (Bishop takes f5) 16 Qxc6 (Queen takes c6) wins the loose queenside knight. This is the delayed cost of ...b6 on move 11.', show: { at: 27, line: 'Nf5 Bxf5 Bxf5 Qxc6', captions: ['The knight interrupts the bishop’s path to h7.', 'White removes the blocking knight.', 'Black recaptures with the bishop.', 'The queen takes the undefended c6-knight: the b-pawn no longer protects it.'] } },
      { text: '2) 14...Bf5 (Bishop to f5) fails similarly: 15 Bxf5 (Bishop takes f5) Nxf5 (Knight takes f5) 16 Qxc6 (Queen takes c6) again wins the unprotected knight.', show: { at: 27, line: 'Bf5 Bxf5 Nxf5 Qxc6', captions: ['This time the bishop blocks the diagonal.', 'White exchanges the blocking bishop.', 'The knight recaptures.', 'The queen again collects the loose knight on c6.'] } },
      { text: '3) 14...f5 (Pawn to f5) leaves the bishop on e6 available for capture. White should simply take it—the point of Tartakower’s advice to take the offered material before discussing it.', show: { at: 27, line: 'f5 Qxe6+', captions: ['Moving the f-pawn removes its protection of e6, exposing the bishop to the queen on h6.', 'White takes the undefended bishop with check.'] } },
    ],
    '15w': [
      { text: 'White again threatens Qh7# (Queen to h7, checkmate). This is quicker than the forceful 15 Bxg6 (Bishop takes g6) fxg6 (Pawn takes g6) 16 Qxg6+ (Queen takes g6, check), followed by Qxe6 (Queen takes e6), which wins material and should eventually win the game.', show: [
        { title: 'The knight renews the mating threat', description: 'The knight on g5 supports h7, so the queen again threatens mate there.', category: 'plan', arrows: [['h6', 'h7'], ['g5', 'h7']] },
        { at: 28, line: 'Bxg6 fxg6 Qxg6+', captions: ['White removes the knight defending h7.', 'Black’s f-pawn recaptures.', 'White captures with check and can next target e6.'] },
        { title: 'The slower material-winning plan', description: 'After Qxg6+ and Black’s unspecified answer to check, White intends Qxe6 to win the bishop.', category: 'plan', at: { kind: 'line', ply: 28, moves: ['Bxg6', 'fxg6', 'Qxg6+'] }, arrows: [['g6', 'e6']], highlights: ['e6'] },
      ] },
      'Blackburne follows the principle associated with the nineteenth-century master von der Lasa: choose the simplest, shortest route to victory.',
    ],
    '15b': [{ text: 'The rook moves away to give the king an escape square on f8.', show: { title: 'An escape square for the king', description: 'Leaving f8 allows the king to move there if White checks on h7.', category: 'plan', highlights: ['f8'], arrows: [['g8', 'f8']] } }],
    '16w': [
      { text: 'White has several winning choices. One is 16 Bxg6 (Bishop takes g6): if 16...fxg6 (Pawn takes g6), then 17 Qh7# (Queen to h7, checkmate). Another is 16 Nh7 (Knight to h7), intending Nf6+ (Knight to f6, check), followed by a quick mate.', show: [
        { at: 30, line: 'Bxg6 fxg6 Qh7#', captions: ['White removes the knight guarding h7.', 'This recapture abandons the defence.', 'The queen mates, supported by the knight on g5.'] },
        { at: 30, line: 'Nh7', captions: ['The knight prepares to reach f6 with check.'] },
        { title: 'The knight’s intended checking route', description: 'After Nh7, White intends Nf6+ and a quick mating attack. Black’s intervening reply is not given.', category: 'plan', at: { kind: 'line', ply: 30, moves: ['Nh7'] }, arrows: [['h7', 'f6']] },
      ] },
      { text: 'Rxf7 (Rook takes f7), the move played, cuts off the king’s escape and renews the immediate mating threat.', show: { title: 'The rook cuts off f8', description: 'The rook on f7 controls the king’s escape square f8 while White threatens Qh7 mate.', category: 'piece-action', arrows: [['f7', 'f8']], highlights: ['h7'] } },
    ],
    '16b': ['Black must capture the rook to keep playing; otherwise the mating attack leaves resignation as the practical alternative.'],
    '17w': ['The queen check forces the king onto the square where the final blow will work.'],
    '17b': ['Moving to f8 is Black’s only legal response.'],
    '18w': ['The game shows the danger of choosing reasonable-looking moves without examining their consequences. Blackburne played this game and seven others simultaneously without seeing the boards. His orderly development and methodical preparation defeated an opponent who could see the pieces but planned only one move at a time.'],
  },
} satisfies GameDraft;



