import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { act, useEffect, useMemo } from "react";
import { GameProvider, useGame } from "../src/context/GameContext";
import { PreviewBoardProvider, usePreviewBoard, type PreviewGroup } from "../src/context/PreviewBoardContext";
import { useKeyboardNavigation } from "../src/hooks/useKeyboardNavigation";
import { useGameNavigation } from "../src/hooks/useGameNavigation";
import { ClickableNotation } from "../src/components/game/ClickableNotation";
import { TapZones } from "../src/components/game/TapZones";
import type { Game } from "../src/types/game";

const game: Game = JSON.parse(readFileSync("src/data/games/game-01.json", "utf8"));
function makeGroup(id: string, count: number): PreviewGroup {
  return { id, contextLabel: "Test", triggerText: id, payload: { mode: "stack",
    items: Array.from({ length: count }, (_, index) => ({
      id: `${id}-${index}`, category: "piece-action", title: `Diagram ${index}`,
      description: "Test diagram", fen: game.moves[0].white!.fenAfter, highlights: [],
    })),
  } };
}
function Sequence({ groups }: { groups: PreviewGroup[] }) {
  const { setPreviewSequence } = usePreviewBoard();
  useEffect(() => { setPreviewSequence(groups); return () => setPreviewSequence([]); }, [groups, setPreviewSequence]);
  return groups.map(group => <ClickableNotation key={group.id} group={group}>{group.id}</ClickableNotation>);
}
function Harness() {
  useKeyboardNavigation();
  const { state, totalHalfMoves } = useGame();
  const { activeGroup, activeItemIndex, clearPreviews } = usePreviewBoard();
  const { canGoNext, canGoPrevious, readingStatus } = useGameNavigation();
  const index = state.currentMoveIndex;
  const groups = useMemo(() => index === 0 ? [makeGroup("first", 2), makeGroup("second", 1)]
    : index === 2 || index === totalHalfMoves - 1 ? [makeGroup("later", 2)] : [], [index, totalHalfMoves]);
  // Same lifecycle as the real reader: child registers the new sequence,
  // then the explanation clears the old selection, then pending back-navigation resolves.
  useEffect(() => { clearPreviews(); }, [index, clearPreviews]);
  return <>
    <output data-testid="move">{index}</output>
    <output data-testid="preview">{activeGroup ? `${activeGroup.id}:${activeItemIndex}` : "closed"}</output>
    <output data-testid="next">{String(canGoNext)}</output>
    <output data-testid="previous">{String(canGoPrevious)}</output>
    <output data-testid="status">{readingStatus}</output>
    <Sequence groups={groups} />
    <TapZones />
    <button type="button">Ordinary action</button>
    <input aria-label="Editable control" />
  </>;
}
test("reading navigation is reversible across stacks, passages, empty moves, and game boundaries", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost" });
  const globals = { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true };
  const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value, writable: true });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(dom.window.document.getElementById("root")!);
  try {
    await act(async () => root.render(<GameProvider game={game}><PreviewBoardProvider><Harness /></PreviewBoardProvider></GameProvider>));
    const document = dom.window.document;
    const value = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.textContent;
    const press = async (key: string, target: Element = document.body, shiftKey = false) => {
      const event = new dom.window.KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true });
      await act(async () => { target.dispatchEvent(event); });
      return event;
    };
    const right = () => press("ArrowRight");
    const left = () => press("ArrowLeft");
    const position = (move: number, preview: string) => {
      assert.equal(value("move"), String(move));
      assert.equal(value("preview"), preview);
    };
    assert.equal(value("previous"), "false");
    await right(); position(0, "closed");
    await right(); position(0, "first:0");
    await right(); position(0, "first:1");
    await right(); position(0, "second:0");
    assert.equal(value("status"), "Passage 2 of 2 · Diagram 1 of 1");
    await left(); position(0, "first:1");
    await left(); position(0, "first:0");
    await left(); position(0, "closed");
    await right(); await right(); await right();
    await right(); position(1, "closed");
    await left(); position(0, "second:0");
    await right(); position(1, "closed");
    await right(); position(2, "closed");
    await left(); position(1, "closed");
    await right(); position(2, "closed"); // No stale pending request from the empty move.
    await right(); position(2, "later:0");
    await press("ArrowRight", document.body, true); position(3, "closed");

    await press("Home");
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Next reading step"]')!.click());
    position(0, "closed");
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Next reading step"]')!.click());
    position(0, "first:0");
    await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Previous reading step"]')!.click());
    position(0, "closed");

    const passage = document.querySelector<HTMLElement>('[role="button"]')!;
    assert.equal(passage.tabIndex, 0);
    await press("Enter", passage); position(0, "first:0");
    await press("Escape"); position(0, "closed");
    assert.equal(document.activeElement, passage);
    assert.equal((await press(" ", passage)).defaultPrevented, true);
    position(0, "first:0");
    await press(" ", passage); position(0, "closed");
    assert.equal((await press("ArrowRight", document.querySelector("input")!)).defaultPrevented, false);
    position(0, "closed");
    assert.equal((await press(" ", document.querySelector("button")!)).defaultPrevented, false);

    await press("End");
    const finalIndex = Number(value("move"));
    assert.equal(value("next"), "true", "last move annotations must still be reachable");
    await right(); position(finalIndex, "later:0");
    await right(); position(finalIndex, "later:1");
    assert.equal(value("next"), "false");
    await right(); position(finalIndex, "later:1");
    await left(); position(finalIndex, "later:0");
    await press("Home"); position(-1, "closed");
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
