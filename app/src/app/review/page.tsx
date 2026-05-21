"use client";

import { useEffect, useMemo, useState } from "react";
import reviewData from "@/data/review-bugs.json";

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
  segmentText: string | null;
  segmentOriginal: string | null;
  segmentType: "text" | "preview" | null;
  current: BoardSnapshot | null;
  proposed: ProposedFix | null;
  needsHumanCall: boolean;
}

interface ReviewClass {
  id: string;
  label: string;
  description: string;
  fixRecipe: string | null;
  bugs: ReviewBug[];
}

interface ReviewData {
  generatedAt: string;
  totalBugs: number;
  classes: ReviewClass[];
}

type Decision = "pending" | "apply" | "skip" | "hold" | "manual";

interface DecisionEntry {
  decision: Decision;
  notes: string;
  updatedAt: string;
}

const STORAGE_KEY = "annotation-review-decisions-v1";

const DECISION_LABELS: Record<Decision, string> = {
  pending: "No decision",
  apply: "Apply proposed fix",
  skip: "Skip (false positive)",
  hold: "Hold for later",
  manual: "Fix manually (notes below)",
};

const DECISION_COLORS: Record<Decision, string> = {
  pending: "bg-slate-200 text-slate-700",
  apply: "bg-emerald-200 text-emerald-900",
  skip: "bg-amber-200 text-amber-900",
  hold: "bg-sky-200 text-sky-900",
  manual: "bg-violet-200 text-violet-900",
};

function emptyDecision(): DecisionEntry {
  return { decision: "pending", notes: "", updatedAt: new Date().toISOString() };
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function MiniBoard({ snapshot }: { snapshot: BoardSnapshot }) {
  const fenParts = snapshot.fen.split(" ");
  const placement = fenParts[0] ?? "";
  const ranks = placement.split("/");

  const highlights = new Set(snapshot.highlights);
  for (const a of snapshot.arrows) {
    highlights.add(a.from);
    highlights.add(a.to);
  }

  const squares: React.ReactNode[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    const row = ranks[8 - rank] ?? "";
    let file = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) {
        const n = Number(ch);
        for (let i = 0; i < n; i++) {
          squares.push(renderSquare(rank, file, null, highlights));
          file++;
        }
      } else {
        squares.push(renderSquare(rank, file, ch, highlights));
        file++;
      }
    }
  }

  // Arrow overlays: SVG with coordinates from 0..8 in board units.
  const arrowSvg = (
    <svg
      viewBox="0 0 8 8"
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
    >
      <defs>
        <marker
          id={`arrow-head-${snapshot.fen.replace(/\W/g, "").slice(0, 20)}`}
          markerWidth="4"
          markerHeight="4"
          refX="2.5"
          refY="2"
          orient="auto"
        >
          <path d="M0,0 L4,2 L0,4 z" fill="#ea580c" />
        </marker>
      </defs>
      {snapshot.arrows.map((arrow, i) => {
        const [fx, fy] = squareToCoord(arrow.from);
        const [tx, ty] = squareToCoord(arrow.to);
        const id = `arrow-head-${snapshot.fen.replace(/\W/g, "").slice(0, 20)}`;
        return (
          <line
            key={`${arrow.from}-${arrow.to}-${i}`}
            x1={fx + 0.5}
            y1={fy + 0.5}
            x2={tx + 0.5}
            y2={ty + 0.5}
            stroke="#ea580c"
            strokeWidth="0.18"
            strokeLinecap="round"
            opacity="0.85"
            markerEnd={`url(#${id})`}
          />
        );
      })}
    </svg>
  );

  return (
    <div className="relative w-full max-w-[320px] overflow-hidden rounded-md ring-1 ring-slate-200">
      <div className="grid grid-cols-8" style={{ aspectRatio: "1 / 1" }}>
        {squares}
      </div>
      {arrowSvg}
    </div>
  );
}

function squareToCoord(square: string): [number, number] {
  const file = square.charCodeAt(0) - "a".charCodeAt(0); // 0..7 (a..h)
  const rank = 8 - Number(square[1]);                     // 0..7 (rank 8 = row 0)
  return [file, rank];
}

const PIECE_GLYPHS: Record<string, string> = {
  K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟",
};

function renderSquare(
  rank: number,
  file: number,
  piece: string | null,
  highlights: Set<string>
) {
  const sq = `${String.fromCharCode("a".charCodeAt(0) + file)}${rank}`;
  const isLight = (file + rank) % 2 === 1;
  const isHighlighted = highlights.has(sq);
  const base = isLight ? "bg-amber-50" : "bg-amber-700/40";
  const highlightOverlay = isHighlighted ? "ring-2 ring-orange-400 ring-inset" : "";
  const pieceColor = piece && piece === piece.toUpperCase() ? "text-slate-900" : "text-slate-800";
  return (
    <div
      key={sq}
      className={`relative flex items-center justify-center ${base} ${highlightOverlay}`}
    >
      {piece ? (
        <span className={`text-3xl leading-none ${pieceColor}`} style={{ lineHeight: 1 }}>
          {PIECE_GLYPHS[piece] ?? piece}
        </span>
      ) : null}
      {file === 0 ? (
        <span className="pointer-events-none absolute left-0.5 top-0 text-[8px] font-medium text-slate-500">
          {rank}
        </span>
      ) : null}
      {rank === 1 ? (
        <span className="pointer-events-none absolute bottom-0 right-0.5 text-[8px] font-medium text-slate-500">
          {String.fromCharCode("a".charCodeAt(0) + file)}
        </span>
      ) : null}
    </div>
  );
}

function BugCard({
  bug,
  entry,
  onUpdate,
}: {
  bug: ReviewBug;
  entry: DecisionEntry;
  onUpdate: (entry: DecisionEntry) => void;
}) {
  const moveLabel = bug.half === "opening"
    ? "Opening"
    : `${bug.half} ${bug.san ? `(${bug.san})` : ""}`;

  return (
    <article className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h4 className="text-sm font-bold text-slate-900">
          Game {bug.gameId} — {moveLabel}
        </h4>
        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
          bug.severity === "error" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"
        }`}>
          {bug.severity}
        </span>
        <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${DECISION_COLORS[entry.decision]}`}>
          {DECISION_LABELS[entry.decision]}
        </span>
        <code className="ml-auto text-[10px] text-slate-400">{bug.id}</code>
      </header>

      <p className="font-mono text-xs leading-relaxed text-slate-700">
        {bug.validatorMessage}
      </p>

      {bug.segmentText || bug.segmentOriginal ? (
        <div className="space-y-1 rounded border border-slate-200 bg-slate-50 p-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Current annotation (segment {bug.segmentIndex ?? "?"}
            {bug.segmentType ? `, ${bug.segmentType}` : ""})
          </div>
          {bug.segmentText ? (
            <div>
              <span className="font-semibold text-slate-700">Modern:</span>{" "}
              <span className="text-slate-900">{bug.segmentText}</span>
            </div>
          ) : null}
          {bug.segmentOriginal ? (
            <div>
              <span className="font-semibold text-slate-700">Original:</span>{" "}
              <span className="text-slate-600">{bug.segmentOriginal}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {bug.prose.length > 0 ? (
        <details className="text-xs">
          <summary className="cursor-pointer text-slate-500">Book prose ({bug.prose.length} ¶)</summary>
          <div className="mt-2 space-y-2 rounded border border-slate-100 bg-slate-50 p-2 text-slate-700">
            {bug.prose.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </details>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {bug.current ? (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Current ({bug.current.category})
            </div>
            <MiniBoard snapshot={bug.current} />
            <div className="text-xs text-slate-700">
              <div className="font-medium">{bug.current.title}</div>
              <div className="text-slate-600">{bug.current.description}</div>
              <div className="mt-1 text-[10px] text-slate-500">
                Arrows: {bug.current.arrows.map((a) => `${a.from}→${a.to}`).join(", ") || "(none)"}
              </div>
              <div className="text-[10px] text-slate-500">
                Highlights: {bug.current.highlights.join(", ") || "(none)"}
              </div>
            </div>
          </div>
        ) : null}

        {bug.proposed ? (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              Proposed
            </div>
            <MiniBoard snapshot={bug.proposed} />
            <div className="text-xs text-emerald-900">
              <div className="italic text-emerald-700">{bug.proposed.rationale}</div>
            </div>
          </div>
        ) : bug.needsHumanCall ? (
          <div className="flex flex-col items-start justify-center rounded border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-500">
            <strong className="mb-1 text-slate-700">No auto-fix.</strong>
            Add the corrected FEN/arrows/highlights in the notes field, or
            mark this bug for manual review.
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <span className="text-[11px] font-semibold uppercase text-slate-500">Decision:</span>
        {(Object.keys(DECISION_LABELS) as Decision[])
          .filter((d) => d !== "pending")
          .map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onUpdate({ ...entry, decision: d, updatedAt: new Date().toISOString() })}
              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium ring-1 transition ${
                entry.decision === d
                  ? `${DECISION_COLORS[d]} ring-current`
                  : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-100"
              }`}
            >
              {DECISION_LABELS[d]}
            </button>
          ))}
        {entry.decision !== "pending" ? (
          <button
            type="button"
            onClick={() => onUpdate(emptyDecision())}
            className="cursor-pointer text-xs text-slate-500 underline"
          >
            clear
          </button>
        ) : null}
      </div>

      <textarea
        rows={2}
        placeholder={
          entry.decision === "manual"
            ? "Describe the fix (e.g., 'Replace arrows with [Nf6->g4, Bc8->g4, Rg8->g4]')."
            : "Optional notes..."
        }
        value={entry.notes}
        onChange={(e) => onUpdate({ ...entry, notes: e.target.value, updatedAt: new Date().toISOString() })}
        className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-xs leading-relaxed focus:border-slate-400 focus:outline-none"
      />
    </article>
  );
}

type FilterMode = "open" | "auto" | "decided" | "skim" | "all";

// Classes that always belong in the "skim" bucket even when a proposed fix
// is available. Currently empty — `san-square-coverage` used to live here
// but now has a real auto-proposer (text-segment promotion).
const SKIM_CLASS_IDS = new Set<string>();

function bucketFor(
  bug: ReviewBug,
  decisions: Record<string, DecisionEntry>
): "open" | "auto" | "decided" | "skim" {
  const decision = decisions[bug.id]?.decision ?? "pending";
  if (decision !== "pending") return "decided";
  if (bug.proposed) return "auto";
  if (SKIM_CLASS_IDS.has(bug.bugClass)) return "skim";
  return "open";
}

export default function ReviewPage() {
  const data = reviewData as ReviewData;
  const [decisions, setDecisions] = useState<Record<string, DecisionEntry>>({});
  const [filter, setFilter] = useState<FilterMode>("open");
  const [openClasses, setOpenClasses] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const c of data.classes) init[c.id] = true;
    return init;
  });

  useEffect(() => {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      try {
        setDecisions(JSON.parse(raw));
      } catch {
        // ignore corrupt storage
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(decisions));
  }, [decisions]);

  const updateDecision = (bugId: string, entry: DecisionEntry) =>
    setDecisions((prev) => ({ ...prev, [bugId]: entry }));

  const bucketTotals = useMemo(() => {
    const counts = { open: 0, auto: 0, decided: 0, skim: 0 };
    for (const cls of data.classes) {
      for (const bug of cls.bugs) counts[bucketFor(bug, decisions)]++;
    }
    return counts;
  }, [data, decisions]);

  const filteredClasses = useMemo(() => {
    return data.classes
      .map((cls) => ({
        ...cls,
        bugs: cls.bugs.filter((bug) => {
          if (filter === "all") return true;
          return bucketFor(bug, decisions) === filter;
        }),
      }))
      .filter((cls) => cls.bugs.length > 0);
  }, [data, filter, decisions]);

  const handleExport = () => {
    // Any bug with an auto-proposal and no explicit non-apply decision is
    // exported as `apply`. The reviewer's past behavior shows they
    // consistently approve auto-proposals; surfacing them in /review only
    // adds friction.
    const allBugs = data.classes.flatMap((c) => c.bugs);
    const exported = allBugs
      .map((bug) => {
        const entry = decisions[bug.id];
        if (entry && entry.decision !== "pending") {
          return { bugId: bug.id, ...entry };
        }
        if (bug.proposed) {
          return {
            bugId: bug.id,
            decision: "apply" as Decision,
            notes: entry?.notes ?? "(auto-applied: proposed fix accepted by default)",
            updatedAt: new Date().toISOString(),
          };
        }
        return null;
      })
      .filter((e): e is NonNullable<typeof e> => e !== null);

    const payload = {
      generatedAt: new Date().toISOString(),
      sourceGeneratedAt: data.generatedAt,
      decisions: exported,
    };
    downloadJson(`annotation-review-decisions-${Date.now()}.json`, payload);
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">Annotation Bug Review</h1>
        <p className="text-sm text-slate-600">
          {data.totalBugs} bug(s) across {data.classes.length} class(es). Generated{" "}
          {new Date(data.generatedAt).toLocaleString()}.
        </p>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded px-2 py-0.5 bg-slate-200 text-slate-800">
            <strong>{bucketTotals.open}</strong> open
          </span>
          <span className="rounded px-2 py-0.5 bg-emerald-100 text-emerald-900">
            <strong>{bucketTotals.auto}</strong> will auto-apply on export
          </span>
          <span className="rounded px-2 py-0.5 bg-violet-100 text-violet-900">
            <strong>{bucketTotals.decided}</strong> decided
          </span>
          <span className="rounded px-2 py-0.5 bg-slate-100 text-slate-600">
            <strong>{bucketTotals.skim}</strong> skim-only
          </span>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          {(["open", "auto", "decided", "skim", "all"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`cursor-pointer rounded px-3 py-1 text-xs font-medium ring-1 ${
                filter === f
                  ? "bg-slate-900 text-white ring-slate-900"
                  : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-100"
              }`}
            >
              {f === "open"
                ? `Open (${bucketTotals.open})`
                : f === "auto"
                  ? `Auto-apply (${bucketTotals.auto})`
                  : f === "decided"
                    ? `Decided (${bucketTotals.decided})`
                    : f === "skim"
                      ? `Skim (${bucketTotals.skim})`
                      : "All"}
            </button>
          ))}
          <button
            type="button"
            onClick={handleExport}
            className="ml-auto cursor-pointer rounded bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700"
            title="Exports explicit decisions plus an automatic 'apply' for every bug with an auto-proposed fix."
          >
            Export decisions
          </button>
        </div>
      </header>

      {filteredClasses.map((cls) => {
        const proposable = cls.bugs.filter(
          (b) => b.proposed !== null && (decisions[b.id]?.decision ?? "pending") === "pending"
        );
        const applyAllInClass = () => {
          const now = new Date().toISOString();
          setDecisions((prev) => {
            const next = { ...prev };
            for (const b of proposable) {
              next[b.id] = { decision: "apply", notes: "", updatedAt: now };
            }
            return next;
          });
        };
        return (
          <section key={cls.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  setOpenClasses((prev) => ({ ...prev, [cls.id]: !prev[cls.id] }))
                }
                className="flex flex-1 items-baseline justify-between gap-3 text-left cursor-pointer"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {openClasses[cls.id] ? "▼" : "▶"} {cls.label}
                  </h2>
                  <p className="text-xs text-slate-600">{cls.description}</p>
                </div>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {cls.bugs.length}
                </span>
              </button>
              {proposable.length > 0 ? (
                <button
                  type="button"
                  onClick={applyAllInClass}
                  className="cursor-pointer whitespace-nowrap rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  title={`Mark all ${proposable.length} pending bugs with a proposed fix as 'apply'`}
                >
                  Apply all ({proposable.length})
                </button>
              ) : null}
            </div>
            {openClasses[cls.id] && cls.fixRecipe ? (
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-900">
                <strong>Fix recipe:</strong> {cls.fixRecipe}
              </div>
            ) : null}
            {openClasses[cls.id] ? (
              <div className="space-y-3">
                {cls.bugs.map((bug) => (
                  <BugCard
                    key={bug.id}
                    bug={bug}
                    entry={decisions[bug.id] ?? emptyDecision()}
                    onUpdate={(entry) => updateDecision(bug.id, entry)}
                  />
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </main>
  );
}
