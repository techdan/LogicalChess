import assert from "node:assert/strict";
import { test } from "node:test";
import { findExactSourceRef, syncHalf } from "./sync-source-refs";
import type { HalfMoveAnnotation, MoveExplanation, SourceRef } from "../src/types/game";

function fixture(original: string, sourceRefs?: SourceRef[]): HalfMoveAnnotation {
  return { segments: [{ type: "preview", original, text: "A modern explanation.", sourceRefs,
    preview: { mode: "single", items: [] } }] };
}

function source(...paragraphs: string[]): MoveExplanation {
  return { original: paragraphs.join("\n\n"), summary: "", keyPrinciples: [], source: { hash: "", paragraphs } };
}

test("an exact quote selects its full claim, including punctuation and Unicode offsets", () => {
  const paragraph = "♞ The bishop attacks f7. Keep the king safe.";
  const quote = "The bishop attacks f7.";
  const ref = findExactSourceRef(quote, [paragraph]);
  assert.deepEqual(ref, { paragraphIndex: 0, start: 2, end: 24 });
  assert.equal(paragraph.slice(ref!.start, ref!.end), quote);
});

test("shared chess tokens, word overlap and sentence order never assign a link", () => {
  for (const quote of ["Attack f7 with the knight.", "The bishop is trapped.", "", "Unrelated idea."]) {
    assert.equal(findExactSourceRef(quote, ["The bishop attacks f7."]), null);
  }
});

test("repeated quotes within or across paragraphs require an explicit range", () => {
  assert.equal(findExactSourceRef("f7", ["Attack f7, defend f7."]), null);
  assert.equal(findExactSourceRef("Attack f7.", ["Attack f7.", "Attack f7."]), null);
});

test("reviewed exact source range survives even when modern prose differs", () => {
  const refs = [{ paragraphIndex: 0, start: 0, end: 10 }];
  const annotation = fixture("Attack f7.", refs);
  assert.deepEqual(syncHalf(annotation, source("Attack f7.", "Defend f7.")), { added: 0, preserved: 1, unresolved: [] });
  assert.equal(annotation.segments[0].sourceRefs, refs);
});

test("plain text is anchored too, retaining boundary whitespace", () => {
  const annotation: HalfMoveAnnotation = { segments: [{ type: "text", original: " End.", text: " The conclusion." }] };
  assert.deepEqual(syncHalf(annotation, source("Start. End.")), { added: 1, preserved: 0, unresolved: [] });
  assert.deepEqual(annotation.segments[0].sourceRefs, [{ paragraphIndex: 0, start: 6, end: 11 }]);
});

test("stale in-bounds ranges are rejected without silent reassignment", () => {
  const annotation = fixture("Attack f7.", [{ paragraphIndex: 0, start: 0, end: 10 }]);
  assert.deepEqual(syncHalf(annotation, source("Defend f7.")).unresolved, [0]);
});

test("missing exact links are added once and syncing is idempotent", () => {
  const annotation = fixture("Attack f7.");
  assert.deepEqual(syncHalf(annotation, source("Attack f7.")), { added: 1, preserved: 0, unresolved: [] });
  const saved = JSON.stringify(annotation);
  assert.deepEqual(syncHalf(annotation, source("Attack f7.")), { added: 0, preserved: 1, unresolved: [] });
  assert.equal(JSON.stringify(annotation), saved);
});

test("invalid reviewed ranges and absent source are reported without replacement", () => {
  const refs = [{ paragraphIndex: 0, start: 0, end: 100 }];
  const annotation = fixture("Attack f7.", refs);
  assert.deepEqual(syncHalf(annotation, source("Attack f7.")).unresolved, [0]);
  assert.equal(annotation.segments[0].sourceRefs, refs);
  assert.deepEqual(syncHalf(fixture("Attack f7.")).unresolved, [0]);
});
