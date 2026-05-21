/**
 * Apply review decisions exported from the /review page.
 *
 * The /review page lets a reviewer mark each bug with: apply | skip | hold | manual.
 * This script reads an exported decisions JSON and applies the `apply`
 * decisions to the matching annotation files using the bug's `proposed` fix
 * from review-bugs.json. Other decisions are reported to stdout for the
 * reviewer to act on manually.
 *
 * Usage:
 *   npx tsx scripts/apply-review-decisions.ts <decisions.json>
 *
 * Re-run scripts/build-review-data.ts after applying to refresh the bug list.
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type { GameAnnotations } from "../src/types/game";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GAMES_DIR = path.join(__dirname, "../src/data/games");
const REVIEW_BUGS_PATH = path.join(__dirname, "../src/data/review-bugs.json");

interface BoardSnapshot {
  fen: string;
  highlights: string[];
  arrows: { from: string; to: string }[];
  title: string;
  description: string;
  category: string;
}

interface ProposedFix extends BoardSnapshot {
  rationale: string;
  promoteFromText?: boolean;
  proposedItemId?: string;
}

interface ReviewBug {
  id: string;
  gameId: number;
  half: string;
  san: string | null;
  segmentIndex: number | null;
  itemIndex: number | null;
  bugClass: string;
  severity: "error" | "warn";
  validatorMessage: string;
  prose: string[];
  current: BoardSnapshot | null;
  proposed: ProposedFix | null;
  needsHumanCall: boolean;
}

interface ReviewClass {
  bugs: ReviewBug[];
}

interface ReviewData {
  classes: ReviewClass[];
}

interface DecisionExport {
  generatedAt: string;
  sourceGeneratedAt: string;
  decisions: Array<{
    bugId: string;
    decision: "pending" | "apply" | "skip" | "hold" | "manual";
    notes: string;
    updatedAt: string;
  }>;
}

interface ApplySummary {
  applied: Array<{ bugId: string; gameId: number; half: string; rationale: string }>;
  skipped: Array<{ bugId: string; gameId: number; half: string; reason: string }>;
  manual: Array<{ bugId: string; gameId: number; half: string; notes: string; validator: string }>;
  held: Array<{ bugId: string; gameId: number; half: string }>;
  pending: number;
  unmatched: string[];
}

function loadJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function writeJson(filePath: string, value: unknown): void {
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf-8");
}

function annotationPath(gameId: number): string {
  const id = String(gameId).padStart(2, "0");
  return path.join(GAMES_DIR, `game-${id}.annotation.json`);
}

function applyProposed(annotation: GameAnnotations, bug: ReviewBug): boolean {
  if (!bug.proposed) return false;
  if (bug.segmentIndex === null) return false;

  let halfMoveAnn: GameAnnotations["opening"] | undefined;
  if (bug.half === "opening") {
    halfMoveAnn = annotation.opening;
  } else {
    const match = bug.half.match(/^(\d+)([wb])$/);
    if (!match) return false;
    const moveNumber = Number(match[1]);
    const side = match[2] as "w" | "b";
    const moveAnn = annotation.moves.find((m) => m.moveNumber === moveNumber);
    halfMoveAnn = side === "w" ? moveAnn?.white : moveAnn?.black;
  }
  if (!halfMoveAnn) return false;

  const segment = halfMoveAnn.segments[bug.segmentIndex];
  if (!segment) return false;

  // Promotion: convert a text segment into a preview by attaching the
  // proposed item. Used by the bare-square coverage proposer.
  if (bug.proposed.promoteFromText) {
    if (segment.type !== "text") return false;
    const promoted = {
      type: "preview" as const,
      original: segment.original,
      text: segment.text,
      ...(segment.newParagraph ? { newParagraph: segment.newParagraph } : {}),
      ...(segment.notationGloss ? { notationGloss: segment.notationGloss } : {}),
      ...(segment.sourceRefs ? { sourceRefs: segment.sourceRefs } : {}),
      preview: {
        mode: "single" as const,
        items: [
          {
            id: bug.proposed.proposedItemId ?? `auto-${Date.now()}`,
            category: bug.proposed.category,
            title: bug.proposed.title,
            description: bug.proposed.description,
            fen: bug.proposed.fen,
            highlights: bug.proposed.highlights,
            arrows: bug.proposed.arrows,
          },
        ],
      },
    } as typeof segment & { type: "preview" };
    halfMoveAnn.segments[bug.segmentIndex] = promoted as unknown as typeof segment;
    return true;
  }

  if (segment.type !== "preview") return false;
  // Segment-level issues (no item index from the validator) target item 0,
  // matching how build-review-data.ts resolves the snapshot.
  const itemIndex = bug.itemIndex ?? 0;
  const item = segment.preview.items[itemIndex];
  if (!item) return false;

  item.fen = bug.proposed.fen;
  item.highlights = bug.proposed.highlights;
  item.arrows = bug.proposed.arrows;
  return true;
}

function main(): void {
  const decisionsArg = process.argv[2];
  if (!decisionsArg) {
    console.error("Usage: npx tsx scripts/apply-review-decisions.ts <decisions.json>");
    process.exit(2);
  }
  const decisionsPath = path.isAbsolute(decisionsArg) ? decisionsArg : path.resolve(decisionsArg);
  if (!fs.existsSync(decisionsPath)) {
    console.error(`Decisions file not found: ${decisionsPath}`);
    process.exit(2);
  }
  if (!fs.existsSync(REVIEW_BUGS_PATH)) {
    console.error(`Review bugs file not found: ${REVIEW_BUGS_PATH} (run build-review-data.ts first)`);
    process.exit(2);
  }

  const decisionsFile = loadJson<DecisionExport>(decisionsPath);
  const review = loadJson<ReviewData>(REVIEW_BUGS_PATH);
  const bugIndex = new Map<string, ReviewBug>();
  // Secondary index keyed by the stable address prefix (game/half/segment/item)
  // so decisions exported before the hashed ID change can still be matched.
  const addressIndex = new Map<string, ReviewBug[]>();
  for (const cls of review.classes) {
    for (const bug of cls.bugs) {
      bugIndex.set(bug.id, bug);
      const parts = bug.id.split("-");
      const addr = parts.slice(0, 4).join("-"); // g<id>-<half>-<seg>-<item>
      const list = addressIndex.get(addr) ?? [];
      list.push(bug);
      addressIndex.set(addr, list);
    }
  }

  function resolveBug(bugId: string): ReviewBug | null {
    const direct = bugIndex.get(bugId);
    if (direct) return direct;
    const parts = bugId.split("-");
    if (parts.length < 4) return null;
    const addr = parts.slice(0, 4).join("-");
    const matches = addressIndex.get(addr) ?? [];
    // Address match is only safe when there's exactly one bug at that address.
    return matches.length === 1 ? matches[0] : null;
  }

  // Group decisions by game so we open/write each annotation file once.
  const decisionsByGame = new Map<number, Array<{ bug: ReviewBug; decision: DecisionExport["decisions"][number] }>>();
  const summary: ApplySummary = {
    applied: [],
    skipped: [],
    manual: [],
    held: [],
    pending: 0,
    unmatched: [],
  };

  for (const dec of decisionsFile.decisions) {
    const bug = resolveBug(dec.bugId);
    if (!bug) {
      summary.unmatched.push(dec.bugId);
      continue;
    }
    if (dec.decision === "pending") {
      summary.pending++;
      continue;
    }
    if (dec.decision === "skip") {
      summary.skipped.push({
        bugId: bug.id, gameId: bug.gameId, half: bug.half,
        reason: dec.notes || "(no notes)",
      });
      continue;
    }
    if (dec.decision === "hold") {
      summary.held.push({ bugId: bug.id, gameId: bug.gameId, half: bug.half });
      continue;
    }
    if (dec.decision === "manual") {
      summary.manual.push({
        bugId: bug.id, gameId: bug.gameId, half: bug.half,
        notes: dec.notes || "(no notes)",
        validator: bug.validatorMessage,
      });
      continue;
    }
    if (dec.decision === "apply") {
      if (!bug.proposed) {
        summary.manual.push({
          bugId: bug.id, gameId: bug.gameId, half: bug.half,
          notes: `(marked apply but no proposed fix) ${dec.notes}`,
          validator: bug.validatorMessage,
        });
        continue;
      }
      const list = decisionsByGame.get(bug.gameId) ?? [];
      list.push({ bug, decision: dec });
      decisionsByGame.set(bug.gameId, list);
    }
  }

  for (const [gameId, items] of decisionsByGame) {
    const file = annotationPath(gameId);
    const annotation = loadJson<GameAnnotations>(file);
    let changed = 0;
    for (const { bug } of items) {
      if (applyProposed(annotation, bug)) {
        changed++;
        summary.applied.push({
          bugId: bug.id, gameId, half: bug.half,
          rationale: bug.proposed!.rationale,
        });
      } else {
        summary.skipped.push({
          bugId: bug.id, gameId, half: bug.half,
          reason: "could not locate segment/item in annotation",
        });
      }
    }
    if (changed > 0) {
      writeJson(file, annotation);
      console.log(`Updated ${path.basename(file)}: ${changed} fix(es) applied`);
    }
  }

  console.log("");
  console.log("=== Apply summary ===");
  console.log(`  Applied: ${summary.applied.length}`);
  console.log(`  Skipped (false positives): ${summary.skipped.length}`);
  console.log(`  Held for later: ${summary.held.length}`);
  console.log(`  Pending (no decision): ${summary.pending}`);
  console.log(`  Manual queue: ${summary.manual.length}`);
  console.log(`  Unmatched bug ids: ${summary.unmatched.length}`);

  if (summary.manual.length > 0) {
    console.log("");
    console.log("=== Manual queue (next to act on) ===");
    for (const m of summary.manual) {
      console.log(`  - g${m.gameId} ${m.half} (${m.bugId})`);
      console.log(`      validator: ${m.validator}`);
      console.log(`      notes: ${m.notes}`);
    }
  }
}

main();
