/**
 * One-shot conversion of Game 3's flagged single-mode multi-move previews into
 * the category that actually fits each line (see Annotation Guide §5/§9):
 *   - forced lines  -> variation-step stacks (final ply may be tactical-motif)
 *   - "X or Y"      -> two single-mode alternative-move previews
 *   - same-side plan-> one single-mode `plan` preview with intention arrows
 *
 * Every board FEN/arrow/title is produced by deterministic chess.js replay (the
 * project hard constraint); only the prose `text`/`description` is authored.
 * Re-running on an already-converted file is unsafe (segment indices shift on
 * splits) — this script is meant to run once against the flagged baseline.
 *
 * Usage: npx tsx scripts/convert-game3-previews.ts
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { Chess } from "chess.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FILE = path.join(__dirname, "../src/data/games/game-03.annotation.json");

const PIECE: Record<string, string> = { p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen", k: "King" };

interface Mv { from: string; to: string; piece: string; captured?: string; promotion?: string; san: string; flags: string; }

function gloss(m: Mv, check: boolean, mate: boolean): string {
  if (m.flags.includes("k")) return mate ? "Castle kingside, checkmate" : check ? "Castle kingside, check" : "Castle kingside";
  if (m.flags.includes("q")) return mate ? "Castle queenside, checkmate" : check ? "Castle queenside, check" : "Castle queenside";
  let g = m.captured ? `${PIECE[m.piece]} takes on ${m.to}` : `${PIECE[m.piece]} to ${m.to}`;
  if (m.promotion) g += `, promotes to ${PIECE[m.promotion]}`;
  if (mate) g += ", checkmate"; else if (check) g += ", check";
  return g;
}

// Toggle side-to-move to show a forward plan/threat without inventing a waiting
// move (Annotation Guide §7). Move counters don't affect validation (only the
// first four FEN fields are compared), but we keep the fullmove number sane so
// titles read correctly.
function flipTo(fen: string, side: "w" | "b"): string {
  const p = fen.split(" ");
  if (p[1] === side) return fen;
  const wasBlack = p[1] === "b";
  p[1] = side; p[3] = "-"; p[4] = "0";
  if (side === "w" && wasBlack) p[5] = String(Number(p[5]) + 1);
  return p.join(" ");
}

function anchor(base: string, prefix: string[] | undefined, flip: "w" | "b" | undefined): string {
  const c = new Chess(base);
  for (const san of prefix ?? []) {
    if (!c.move(san)) throw new Error(`prefix move ${san} illegal in ${c.fen()}`);
  }
  return flip ? flipTo(c.fen(), flip) : c.fen();
}

interface StepItem { id: string; category: string; title: string; description: string; fen: string; highlights: string[]; arrows?: { from: string; to: string }[]; }

function buildStack(idPrefix: string, anchorFen: string, sans: string[], descriptions: string[]): StepItem[] {
  if (sans.length !== descriptions.length) throw new Error(`${idPrefix}: ${sans.length} sans vs ${descriptions.length} descriptions`);
  const c = new Chess(anchorFen);
  const items: StepItem[] = [];
  sans.forEach((san, i) => {
    const turn = c.turn();
    const full = Number(c.fen().split(" ")[5]);
    const prefix = turn === "w" ? `${full}.` : `${full}...`;
    const m = c.move(san) as unknown as Mv;
    if (!m) throw new Error(`${idPrefix}: ${san} illegal in ${c.fen()}`);
    const mate = c.isCheckmate();
    const check = c.inCheck();
    const last = i === sans.length - 1;
    const category = last && (mate || check) ? "tactical-motif" : "variation-step";
    items.push({
      id: `${idPrefix}-${category}-${i + 1}`,
      category,
      title: `${prefix}${m.san} (${gloss(m, check, mate)})`,
      description: descriptions[i],
      fen: c.fen(),
      highlights: [m.from, m.to],
      arrows: [{ from: m.from, to: m.to }],
    });
  });
  return items;
}

type Spec =
  | { half: string; seg: number; kind: "stack"; base: string; prefix?: string[]; flip?: "w" | "b"; sans: string[]; text: string; descriptions: string[] }
  | { half: string; seg: number; kind: "plan"; base: string; prefix?: string[]; flip?: "w" | "b"; title: string; description: string; text: string; arrows: { from: string; to: string }[]; highlights: string[] }
  | { half: string; seg: number; kind: "split"; base: string; alts: { san: string; original: string; text: string; description: string; sourceRefs?: unknown }[] };

const A_3w = "rnbqkb1r/ppp1pppp/5n2/3p4/3P4/4PN2/PPP2PPP/RNBQKB1R b KQkq - 0 3";
const A_10w = "r1bqk2r/p3bppp/2n1pn2/1p6/2pPN3/2P2N2/PPB2PPP/R1BQ1RK1 b kq - 0 10";
const A_11w = "r1bq1rk1/p3bppp/2n1pn2/1p6/2pPN3/2P2N2/PPB1QPPP/R1B2RK1 b - - 2 11";
const A_12w = "r2q1rk1/pb2bppp/2n1pn2/1p4N1/2pPN3/2P5/PPB1QPPP/R1B2RK1 b - - 4 12";
const A_13w = "r2q1rk1/pb2bpp1/2n1pN1p/1p4N1/2pP4/2P5/PPB1QPPP/R1B2RK1 b - - 0 13";
const A_14w = "r2q1rk1/pb3pp1/2n1pb1p/1p4N1/2pPQ3/2P5/PPB2PPP/R1B2RK1 b - - 1 14";
const A_14b = "r2q1rk1/pb3p2/2n1pbpp/1p4N1/2pPQ3/2P5/PPB2PPP/R1B2RK1 w - - 0 15";
const A_16b = "r2q1rk1/pb4b1/2n1p1Qp/1p6/2pP4/2P5/PPB2PPP/R1B2RK1 w - - 1 17";
const A_17b = "r2q1r2/pb3kbQ/2n1p2p/1p6/2pP4/2P5/PPB2PPP/R1B2RK1 w - - 3 18";
const A_18w = "r2q1r2/pb3kbQ/2n1p1Bp/1p6/2pP4/2P5/PP3PPP/R1B2RK1 b - - 4 18";
const A_19w = "r2q1r2/pb4bQ/2n1pk1p/1p5B/2pP4/2P5/PP3PPP/R1B2RK1 b - - 6 19";
const A_20w = "r2q1r2/pb2n1bQ/4pk1B/1p5B/2pP4/2P5/PP3PPP/R4RK1 b - - 0 20";
const A_21w = "r2q2r1/pb2n1bQ/4pk1B/1p5B/2pP3P/2P5/PP3PP1/R4RK1 b - - 0 21";

const SPECS: Spec[] = [
  { half: "3b", seg: 1, kind: "split", base: A_3w, alts: [
    { san: "c5", original: "3...c5", text: "3...c5", description: "Black strikes at White's center instead of just maintaining the symmetry.", sourceRefs: [{ paragraphIndex: 0, start: 194, end: 199 }] },
    { san: "Bf5", original: "or to counter by 3...Bf5", text: "or to counter by 3...Bf5", description: "The bishop comes out before ...e6 can shut it in, ready to oppose White's bishop on the b1-h7 diagonal.", sourceRefs: [{ paragraphIndex: 0, start: 200, end: 225 }] },
  ] },
  { half: "10b", seg: 2, kind: "plan", base: A_10w,
    title: "Black's counterplay plan", text: "Black would do better to seek counterplay: the queen to c7, the bishop to b7, and a rook to d8.",
    description: "Instead of castling into the attack, Black regroups - Qc7, Bb7, and Rd8.",
    arrows: [{ from: "d8", to: "c7" }, { from: "c8", to: "b7" }, { from: "a8", to: "d8" }], highlights: ["d8", "c7", "c8", "b7", "a8"] },
  { half: "11w", seg: 1, kind: "stack", base: A_11w, flip: "w", sans: ["Nxf6+", "Bxf6", "Qe4"],
    text: "White already threatens to win a piece: 12.Nxf6+ Bxf6 13.Qe4 hits the kingside and the loose c6 knight at once.",
    descriptions: ["The e4 knight takes f6 with check.", "Black recaptures with the bishop.", "The queen swings to e4, threatening mate on the kingside and the undefended c6 knight."] },
  { half: "12w", seg: 1, kind: "stack", base: A_12w, flip: "w", sans: ["Nxf6+", "Bxf6", "Bxh7+", "Kh8", "Qh5"],
    text: "White threatens the breakthrough 13.Nxf6+ Bxf6 14.Bxh7+, dragging the king into the open.",
    descriptions: ["The knight takes f6 with check.", "Black recaptures with the bishop.", "The bishop sacrifices on h7 with check.", "The king declines and hides in the corner.", "The queen lands on h5 with a crushing attack."] },
  { half: "12b", seg: 2, kind: "stack", base: A_12w, sans: ["Nxe4", "Qxe4"],
    text: "Had Black grabbed the knight with 12...Nxe4, the recapture 13.Qxe4 threatens mate and forces ...g6.",
    descriptions: ["Black captures the e4 knight.", "White recaptures and threatens mate, which would compel 13...g6."] },
  { half: "13b", seg: 3, kind: "stack", base: A_13w, prefix: ["gxf6"], sans: ["Nxe6", "fxe6", "Qg4+", "Kh8", "Qg6", "f5", "Qxh6+", "Kg8", "Qxe6+"],
    text: "The alternative 13...gxf6 loses quickly; White wins by gobbling pawns, starting with 14.Nxe6.",
    descriptions: ["The other knight takes the e6 pawn.", "Black recaptures.", "The queen checks from g4.", "The king goes to h8 (15...Kf7 runs into 16.Qg6#).", "The queen swings to g6, renewing the attack.", "Black blocks with the f-pawn.", "The queen grabs h6 with check.", "The king returns to g8.", "White takes e6 with check, and the last pawn falls next."] },
  { half: "13b", seg: 5, kind: "stack", base: A_13w, prefix: ["gxf6"], sans: ["Nh3", "Kg7", "Bxh6+", "Kxh6", "Qe3+", "Kg7", "Qg3+", "Kh8", "Qh4+", "Kg8", "Qh7#"],
    text: "White can also win with 14.Nh3, intending 15.Bxh6 and a king hunt that ends in mate.",
    descriptions: ["The knight steps back, threatening 15.Bxh6.", "Black guards h6 with the king.", "White sacrifices the bishop with check anyway.", "The king takes the bishop.", "The queen checks from e3.", "The king retreats to g7.", "The queen checks again from g3.", "The king hides on h8.", "The queen checks from h4.", "The king is forced to g8.", "The queen delivers mate on h7."] },
  { half: "14b", seg: 3, kind: "stack", base: A_14w, sans: ["Re8", "Qh7+", "Kf8", "Ne4"],
    text: "Making luft with 14...Re8 looks risky: after 15.Qh7+ Kf8 16.Ne4, White's attack rolls on.",
    descriptions: ["Black makes an escape square for the king.", "White checks with the queen.", "The king steps to f8.", "The knight swings to e4 and the attack continues."] },
  { half: "14b", seg: 12, kind: "stack", base: A_14b, sans: ["Nxf7", "Kxf7", "Qxg6+"],
    text: "White's idea is the knight sacrifice 15.Nxf7: after 15...Kxf7 (or 15...Rxf7) 16.Qxg6+, the attack rages with pawns for the piece.",
    descriptions: ["White sacrifices the knight on f7.", "The king recaptures (15...Rxf7 is met the same way).", "The queen takes g6 with check and a near-winning attack."] },
  { half: "14b", seg: 17, kind: "stack", base: A_14b, prefix: ["Nxf7", "Rxf7"], sans: ["Qxg6+", "Rg7", "Qxh6", "Nxd4"],
    text: "But after 15.Nxf7 Rxf7, the defense holds: 16.Qxg6+ Rg7 17.Qxh6 Nxd4 and Black turns aggressor.",
    descriptions: ["The queen takes g6 with check.", "The rook blocks on g7.", "The queen grabs h6.", "Black hits back with ...Nxd4 and is suddenly the attacker."] },
  { half: "14b", seg: 19, kind: "stack", base: A_14b, prefix: ["Nxf7", "Rxf7", "Qxg6+", "Rg7", "Qxh6", "Nxd4"], flip: "b", sans: ["Ne2+", "Kh1", "Bxg2#"],
    text: "From there Black even threatens mate in two: 18...Ne2+ 19.Kh1 Bxg2#.",
    descriptions: ["The knight checks from e2.", "The king is forced to h1.", "The bishop mates on g2."] },
  { half: "17w", seg: 1, kind: "split", base: A_16b, alts: [
    { san: "Bxh6", original: "17 Bxh6", text: "17.Bxh6", description: "Grabbing the h6 pawn and ripping open lines toward the king.", sourceRefs: [{ paragraphIndex: 0, start: 44, end: 51 }] },
    { san: "Qxe6+", original: "or 17 Qxe6+", text: "or 17.Qxe6+", description: "Snatching the e6 pawn with check.", sourceRefs: [{ paragraphIndex: 0, start: 52, end: 63 }] },
  ] },
  { half: "18w", seg: 3, kind: "plan", base: A_17b, prefix: ["Bxh6"],
    title: "Black's defense after 18.Bxh6", text: "That is stronger than 18.Bxh6, which lets Black hit back with ...Qf6 and ...Rh8.",
    description: "Against 18.Bxh6, Black would reply ...Qf6 followed by ...Rh8 to fight for the kingside.",
    arrows: [{ from: "d8", to: "f6" }, { from: "f8", to: "h8" }], highlights: ["d8", "f6", "f8", "h8"] },
  { half: "18b", seg: 1, kind: "stack", base: A_18w, sans: ["Ke7", "Qxg7+"],
    text: "Not 18...Ke7, when 19.Qxg7+ picks off a pair of bishops.",
    descriptions: ["The king tries to run to e7.", "White takes the g7 bishop with check, winning material."] },
  { half: "19w", seg: 1, kind: "stack", base: A_19w, flip: "w", sans: ["Qg6+", "Ke7", "Qxg7+"],
    text: "White is still angling for 20.Qg6+ Ke7 21.Qxg7+, when both black bishops come off.",
    descriptions: ["The queen checks from g6.", "The king is driven to e7.", "White takes g7 with check and wins the bishops."] },
  { half: "20b", seg: 1, kind: "stack", base: A_20w, flip: "w", sans: ["Qxg7+", "Kf5", "Qe5#"],
    text: "Black had to parry the threat of 21.Qxg7+ Kf5 22.Qe5#.",
    descriptions: ["The queen takes g7 with check.", "The king is forced into the open.", "The queen delivers mate on e5."] },
  { half: "20b", seg: 4, kind: "stack", base: A_20w, sans: ["Bxh6", "Qxh6+", "Kf5", "Rae1"],
    text: "On 20...Bxh6, White intended 21.Qxh6+ Kf5 22.Rae1, when mate by the rook or the g-pawn decides.",
    descriptions: ["Black recaptures the bishop.", "White takes back with check.", "The king is forced to f5.", "The rook joins, and mate by rook or g-pawn is unstoppable."] },
  { half: "21b", seg: 1, kind: "stack", base: A_21w, sans: ["e5", "Bxg7+", "Rxg7", "dxe5+"],
    text: "There was no defense: on 21...e5, 22.Bxg7+ Rxg7 23.dxe5+ wins the rook.",
    descriptions: ["Black tries to block with ...e5.", "White takes g7 with check.", "The rook recaptures.", "The pawn takes e5 with check, and the king must abandon the rook."] },
];

function halfToKey(half: string): { moveNumber: number; side: "white" | "black" } {
  const m = half.match(/^(\d+)([wb])$/);
  if (!m) throw new Error(`bad half ${half}`);
  return { moveNumber: Number(m[1]), side: m[2] === "w" ? "white" : "black" };
}

function main(): void {
  const ann = JSON.parse(fs.readFileSync(FILE, "utf-8"));
  for (const spec of SPECS) {
    const { moveNumber, side } = halfToKey(spec.half);
    const move = ann.moves.find((mm: { moveNumber: number }) => mm.moveNumber === moveNumber);
    const segs = move?.[side]?.segments;
    if (!segs) throw new Error(`no segments for ${spec.half}`);
    const seg = segs[spec.seg];
    if (!seg || seg.type !== "preview") throw new Error(`${spec.half} seg ${spec.seg} is not a preview`);
    const idPrefix = `game-03-${spec.half}`;

    if (spec.kind === "stack") {
      const a = anchor(spec.base, spec.prefix, spec.flip);
      seg.text = spec.text;
      seg.preview = { mode: "stack", items: buildStack(idPrefix, a, spec.sans, spec.descriptions) };
    } else if (spec.kind === "plan") {
      const a = anchor(spec.base, spec.prefix, spec.flip);
      seg.text = spec.text;
      seg.preview = { mode: "single", items: [{ id: `${idPrefix}-plan-1`, category: "plan", title: spec.title, description: spec.description, fen: a, highlights: spec.highlights, arrows: spec.arrows }] };
    } else if (spec.kind === "split") {
      const newSegs = spec.alts.map((alt, idx) => {
        const c = new Chess(spec.base);
        const m = c.move(alt.san) as unknown as Mv;
        if (!m) throw new Error(`${spec.half} split: ${alt.san} illegal in ${spec.base}`);
        const mate = c.isCheckmate(); const check = c.inCheck();
        return {
          type: "preview",
          original: alt.original,
          text: alt.text,
          newParagraph: idx === 0 ? (seg.newParagraph ?? false) : false,
          preview: { mode: "single", items: [{ id: `${idPrefix}-alternative-move-${idx + 1}`, category: "alternative-move", title: `${m.san} (${gloss(m, check, mate)})`, description: alt.description, fen: c.fen(), highlights: [m.from, m.to], arrows: [{ from: m.from, to: m.to }] }] },
          ...(alt.sourceRefs ? { sourceRefs: alt.sourceRefs } : {}),
        };
      });
      segs.splice(spec.seg, 1, ...newSegs);
    }
  }
  fs.writeFileSync(FILE, JSON.stringify(ann, null, 2) + "\n", "utf-8");
  console.log(`Converted ${SPECS.length} flagged previews in ${path.basename(FILE)}`);
}

main();
