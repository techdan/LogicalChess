import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { AnnotatedText } from "../src/components/game/AnnotatedText";
import { PreviewBoardProvider } from "../src/context/PreviewBoardContext";
import { ThemeProvider } from "../src/context/ThemeContext";
import { normalizeBookText } from "../src/lib/text";
import type { Game, GameAnnotations, HalfMoveAnnotation } from "../src/types/game";

function render(annotation: HalfMoveAnnotation, paragraphs: string[], textStyle: "modern" | "original") {
  const html = renderToStaticMarkup(
    <ThemeProvider><PreviewBoardProvider>
      <AnnotatedText annotation={annotation} originalParagraphs={paragraphs} textStyle={textStyle} contextLabel="test" />
    </PreviewBoardProvider></ThemeProvider>
  );
  return new JSDOM(html).window.document;
}

test("Modern adds missing glosses without duplicating authored explanations", () => {
  const document = render({ segments: [{ type: "text", original: "", text: "Play Nf3 (Knight to f3), then consider Bc4 and Qxe4+ (Queen takes e4, check)." }] }, [], "modern");
  const text = document.querySelector("p")!.textContent;
  assert.equal(text, "Play Nf3 (Knight to f3), then consider Bc4 (Bishop to c4) and Qxe4+ (Queen takes e4, check).");
  document.defaultView?.close();
});

test("Original preserves every normalized source paragraph across published games", () => {
  for (const file of readdirSync("src/data/games").filter((file) => file.endsWith(".annotation.json"))) {
    const id = file.match(/^game-(\d+)\.annotation\.json$/)![1];
    const game: Game = JSON.parse(readFileSync(`src/data/games/game-${id}.json`, "utf8"));
    const annotations: GameAnnotations = JSON.parse(readFileSync(`src/data/games/game-${id}.annotation.json`, "utf8"));
    const records = [{ annotation: annotations.opening, explanation: game.opening }];
    for (const move of annotations.moves) {
      const source = game.moves.find((item) => item.moveNumber === move.moveNumber);
      records.push({ annotation: move.white, explanation: source?.white?.explanation });
      records.push({ annotation: move.black, explanation: source?.black?.explanation });
    }
    for (const { annotation, explanation } of records) {
      if (!annotation || !explanation?.source) continue;
      const paragraphs = explanation.source.paragraphs;
      const document = render(annotation, paragraphs, "original");
      assert.deepEqual([...document.querySelectorAll("p")].map((p) => p.textContent),
        paragraphs.map((p) => normalizeBookText(p).replace(/\*([^*]+)\*/g, "$1")));
      assert.equal(document.querySelectorAll("br").length, 0);
      document.defaultView?.close();
    }
  }
});

test("adjacent Modern previews retain one paragraph and expose their selection state", () => {
  const annotations: GameAnnotations = JSON.parse(readFileSync("src/data/games/game-01.annotation.json", "utf8"));
  const annotation = annotations.moves.find((move) => move.moveNumber === 6)!.black!;
  const document = render(annotation, [], "modern");
  assert.equal(document.querySelectorAll("br").length, 0);
  assert.ok([...document.querySelectorAll("p")].some((p) => p.querySelectorAll('[role="button"]').length > 1));
  for (const button of document.querySelectorAll('[role="button"]')) {
    assert.equal(button.getAttribute("aria-pressed"), "false");
    assert.equal(button.getAttribute("aria-controls"), "linked-board-preview");
    assert.ok(button.classList.contains("cursor-pointer"));
  }
});
