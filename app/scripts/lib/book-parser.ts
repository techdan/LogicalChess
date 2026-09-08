import { JSDOM } from "jsdom";
import { Chess } from "chess.js";
import { createHash } from "node:crypto";
import type { Game, HalfMove, MoveExplanation } from "../../src/types/game";

const pieces: Record<string, string> = {
  "Image00003.jpg": "N", "Image00004.jpg": "K", "Image00005.jpg": "Q",
  "Image00006.jpg": "R", "Image00007.jpg": "B",
};

/** Preserve paragraph/italic content; only normalize whitespace and image notation. */
function textOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  for (const img of copy.querySelectorAll("img")) {
    const name = img.getAttribute("src")?.split("/").pop() ?? "";
    if (!pieces[name]) throw new Error(`Unknown inline piece image: ${name}`);
    img.replaceWith(pieces[name]);
  }
  for (const italic of copy.querySelectorAll("i, em")) italic.replaceWith(`*${italic.textContent}*`);
  return (copy.textContent ?? "").replace(/\s+/g, " ").trim()
    .replace(/\b([KQRBN])\s+([a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)/g, "$1$2")
    .replace(/\b([KQRBN][a-h]?[1-8]?x?[a-h][1-8])\s+([+#])/g, "$1$2");
}

function explanation(paragraphs: string[]): MoveExplanation {
  const original = paragraphs.join(" ");
  return { original, summary: "", keyPrinciples: [], source: {
    hash: createHash("sha1").update(original.replace(/\s+/g, " ").trim()).digest("hex"),
    paragraphs,
  } };
}

/** Parse the EPUB's explicit mainline headings, never moves mentioned in prose. */
export function parseBookGame(html: string, section: string): Game {
  const document = new JSDOM(html).window.document;
  const title = document.querySelector("h2");
  if (!title) throw new Error("Missing game metadata heading");
  const lines = title.innerHTML.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "").split("\n").map(s => s.trim()).filter(Boolean);
  const number = lines[0]?.match(/^Game (\d+)$/);
  const players = lines[1]?.split(/\s+[–—-]\s+/);
  const event = lines[2]?.match(/^(.+) (\d{4})$/);
  if (!number || players?.length !== 2 || !event || lines.length !== 4) throw new Error(`Unrecognized game metadata: ${lines.join(" / ")}`);
  const game: Game = { id: Number(number[1]), metadata: {
    gameNumber: Number(number[1]), white: players[0], black: players[1], location: event[1], year: Number(event[2]),
    opening: lines[3], result: "1-0", section,
  }, moves: [], diagrams: [] };
  const chess = new Chess();
  let current: HalfMove | undefined;
  let paragraphs: string[] = [];
  let ply = 0;
  let resultFound = false;
  const flush = () => {
    if (current) current.explanation = explanation(paragraphs);
    else if (paragraphs.length) game.opening = explanation(paragraphs);
    paragraphs = [];
  };
  for (const element of document.querySelectorAll("p, li, div.image")) {
    if (element.matches("div.image")) {
      if (!current) throw new Error("Diagram before first move requires explicit mapping");
      const image = element.querySelector("img")?.getAttribute("src");
      if (!image) throw new Error("Missing diagram image");
      const id = `diagram-${game.diagrams.length + 1}`;
      game.diagrams.push({ id, afterMoveIndex: ply - 1, fen: chess.fen(), originalImagePath: image });
      current.diagramId ??= id;
      continue;
    }
    const text = textOf(element);
    if (!element.matches("p.center")) {
      if (text) paragraphs.push(text);
      continue;
    }
    const result = text.match(/\(?\b(1-0|0-1|1\/2-1\/2)\)?$/);
    if (result) {
      if (resultFound) throw new Error("Duplicate result marker");
      resultFound = true;
      game.metadata.result = result[1] as Game["metadata"]["result"];
    }
    const heading = text.replace(/\s*\*?\(D\)\*?/g, "").replace(/\s*\(?(1-0|0-1|1\/2-1\/2)\)?$/, "").trim();
    if (!heading && result) continue;
    const match = heading.match(/^(\d+)\s*(?:(\.{3}|…)\s*)?([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[O0]-[O0](?:-[O0])?)[!?]*$/);
    if (!match) throw new Error(`Unrecognized move heading: ${text}`);
    const expectedNumber = Math.floor(ply / 2) + 1;
    if (Number(match[1]) !== expectedNumber || Boolean(match[2]) !== (ply % 2 === 1)) throw new Error(`Out-of-order heading: ${text}`);
    flush();
    const san = match[3].replace(/0/g, "O");
    const move = chess.move(san, { strict: true });
    if (move.san !== san) throw new Error(`Noncanonical SAN ${san}; expected ${move.san}`);
    current = { san: move.san, uci: move.from + move.to + (move.promotion ?? ""), from: move.from, to: move.to,
      piece: move.piece, captured: move.captured, promotion: move.promotion,
      isCheck: move.san.includes("+"), isCheckmate: move.san.includes("#"),
      isCastle: /^O-O-O/.test(san) ? "queenside" : /^O-O/.test(san) ? "kingside" : null,
      fenAfter: chess.fen(), explanation: explanation([]),
    };
    if (ply % 2 === 0) game.moves.push({ moveNumber: expectedNumber, white: current, black: null });
    else game.moves.at(-1)!.black = current;
    ply++;
  }
  flush();
  if (!ply || !resultFound) throw new Error("Missing mainline or result");
  return game;
}

export function sourcePacket(game: Game): string {
  const blocks = [`Game ${game.id}: ${game.metadata.white} – ${game.metadata.black}, ${game.metadata.location} ${game.metadata.year}`];
  const add = (key: string, value: MoveExplanation) => blocks.push(`\n${key}\n${value.source!.paragraphs.map((p, i) => `[${i}] ${p}`).join("\n")}`);
  if (game.opening) add("opening", game.opening);
  for (const move of game.moves) for (const side of ["white", "black"] as const) if (move[side]) add(`${move.moveNumber}${side[0]} ${move[side]!.san}`, move[side]!.explanation);
  return blocks.join("\n") + "\n";
}
