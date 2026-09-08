"use client";

import { Fragment, useEffect, useMemo } from "react";
import { ClickableNotation } from "./ClickableNotation";
import { HalfMoveAnnotation, AnnotationSegment, PreviewPayload } from "@/types/game";
import { normalizeBookText } from "@/lib/text";
import { usePreviewBoard, type PreviewGroup } from "@/context/PreviewBoardContext";

export type TextStyle = "modern" | "original";

interface AnnotatedTextProps {
  annotation: HalfMoveAnnotation;
  originalText?: string;
  originalParagraphs?: string[];
  textStyle?: TextStyle;
  contextLabel: string;
}

const INLINE_NOTATION_REGEX =
  /(\d+\.(?:\.\.)?)?(O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)/g;

const PIECE_LABELS: Record<string, string> = {
  K: "King",
  Q: "Queen",
  R: "Rook",
  B: "Bishop",
  N: "Knight",
};

function getInlineNotationGloss(candidate: string): string | null {
  const movePrefixMatch = candidate.match(/^\d+\.(?:\.\.)?/);
  const movePrefix = movePrefixMatch?.[0] ?? "";
  const san = movePrefix ? candidate.slice(movePrefix.length) : candidate;

  if (!(movePrefix || /^O-O/.test(san) || /^[KQRBN]/.test(san) || san.includes("x") || san.includes("="))) {
    return null;
  }

  const sanitizedSan = san.replace(/[?!]+$/g, "");

  if (sanitizedSan.startsWith("O-O-O")) {
    return sanitizedSan.includes("#")
      ? "Castle queenside, checkmate"
      : sanitizedSan.includes("+")
        ? "Castle queenside, check"
        : "Castle queenside";
  }

  if (sanitizedSan.startsWith("O-O")) {
    return sanitizedSan.includes("#")
      ? "Castle kingside, checkmate"
      : sanitizedSan.includes("+")
        ? "Castle kingside, check"
        : "Castle kingside";
  }

  const destinationMatch = sanitizedSan.match(/([a-h][1-8])(?!.*[a-h][1-8])/);
  if (!destinationMatch) {
    return null;
  }

  const destination = destinationMatch[1];
  const pieceLabel = PIECE_LABELS[sanitizedSan[0]] ?? "Pawn";
  let gloss = sanitizedSan.includes("x")
    ? `${pieceLabel} takes on ${destination}`
    : `${pieceLabel} to ${destination}`;

  const promotionMatch = sanitizedSan.match(/=([QRBN])/);
  if (promotionMatch) {
    gloss += `, promotes to ${PIECE_LABELS[promotionMatch[1]]}`;
  }

  if (sanitizedSan.endsWith("#")) {
    gloss += ", checkmate";
  } else if (sanitizedSan.endsWith("+")) {
    gloss += ", check";
  }

  return gloss;
}

function renderInlineNotation(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_NOTATION_REGEX)) {
    const candidate = match[0];
    const startIndex = match.index ?? 0;
    const endIndex = startIndex + candidate.length;
    const previousChar = startIndex > 0 ? text[startIndex - 1] : "";
    const nextChar = endIndex < text.length ? text[endIndex] : "";

    if (/[A-Za-z0-9]/.test(previousChar) || /[A-Za-z0-9]/.test(nextChar)) {
      continue;
    }

    const gloss = getInlineNotationGloss(candidate);
    if (!gloss) {
      continue;
    }
    const hasAuthoredGloss = /^\s*\((?:Pawn|Knight|Bishop|Rook|Queen|King|Castle)\b[^)]*\)/.test(text.slice(endIndex));

    if (lastIndex < startIndex) {
      nodes.push(text.slice(lastIndex, startIndex));
    }

    nodes.push(
      <span key={`${keyPrefix}-n${startIndex}`} className="font-medium">
        {candidate}
        {!hasAuthoredGloss && <span className="opacity-75"> ({gloss})</span>}
      </span>
    );

    lastIndex = endIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
}

// Parse formatting before dividing the paragraph into clickable spans.
function textRuns(text: string) {
  return [...text.matchAll(/\*[^*]+\*|[^*]+|\*/g)].map((match) => {
    const italic = match[0].length > 1 && match[0].startsWith("*");
    return {
      start: match.index + (italic ? 1 : 0),
      end: match.index + match[0].length - (italic ? 1 : 0),
      italic,
    };
  });
}
interface SourceLink {
  segment: Extract<AnnotationSegment, { type: "preview" }>;
  segmentIndex: number;
  start: number;
  end: number;
}

interface SourceLinkGroup {
  links: SourceLink[];
  start: number;
  end: number;
  preview: PreviewPayload;
}

function getSourceParagraphs(originalText?: string, originalParagraphs?: string[]) {
  if (originalParagraphs && originalParagraphs.length > 0) {
    return originalParagraphs.map(normalizeBookText);
  }

  if (!originalText) {
    return [];
  }

  return originalText
    .split(/\n\s*\n/)
    .map(normalizeBookText)
    .filter((paragraph) => paragraph.trim().length > 0);
}

function combinePreviewPayload(links: SourceLink[]): PreviewPayload {
  const items = [...new Map(links.flatMap((link) => link.segment.preview.items)
    .map((item) => [item.id, item])).values()];

  if (links.length === 1) {
    return links[0].segment.preview;
  }

  return {
    mode: "stack",
    items,
  };
}

function buildSourceLinks(annotation: HalfMoveAnnotation): Map<number, SourceLinkGroup[]> {
  const linksByParagraph = new Map<number, SourceLink[]>();

  annotation.segments.forEach((segment, segmentIndex) => {
    if (segment.type !== "preview" || !segment.sourceRefs) {
      return;
    }

    segment.sourceRefs.forEach((sourceRef) => {
      const links = linksByParagraph.get(sourceRef.paragraphIndex) ?? [];
      links.push({
        segment,
        segmentIndex,
        start: sourceRef.start,
        end: sourceRef.end,
      });
      linksByParagraph.set(sourceRef.paragraphIndex, links);
    });
  });

  const groupsByParagraph = new Map<number, SourceLinkGroup[]>();

  linksByParagraph.forEach((links, paragraphIndex) => {
    links.sort((a, b) => a.start - b.start || b.end - a.end);
    const groups: SourceLinkGroup[] = [];

    links.forEach((link) => {
      const previousGroup = groups[groups.length - 1];

      if (!previousGroup || link.start >= previousGroup.end) {
        const preview = combinePreviewPayload([link]);
        groups.push({
          links: [link],
          start: link.start,
          end: link.end,
          preview,
        });
        return;
      }

      previousGroup.links.push(link);
      previousGroup.start = Math.min(previousGroup.start, link.start);
      previousGroup.end = Math.max(previousGroup.end, link.end);
      previousGroup.preview = combinePreviewPayload(previousGroup.links);
    });

    groupsByParagraph.set(paragraphIndex, groups);
  });

  return groupsByParagraph;
}

interface ReadingSpan {
  text: string;
  group?: PreviewGroup;
}

function makeGroup(id: string, contextLabel: string, text: string, payload: PreviewPayload): PreviewGroup {
  return { id: id.toLowerCase().replace(/[^a-z0-9-]+/g, "-"), contextLabel, triggerText: text, payload };
}

/** Rendering and keyboard navigation consume the same spans, so their links cannot drift. */
function buildReadingParagraphs(
  annotation: HalfMoveAnnotation,
  contextLabel: string,
  textStyle: TextStyle,
  sourceParagraphs: string[]
): ReadingSpan[][] {
  if (textStyle === "original") {
    const sourceLinks = buildSourceLinks(annotation);
    return sourceParagraphs.map((paragraph, paragraphIndex) => {
      const spans: ReadingSpan[] = [];
      let cursor = 0;
      for (const link of sourceLinks.get(paragraphIndex) ?? []) {
        if (link.start > cursor) spans.push({ text: paragraph.slice(cursor, link.start) });
        const text = paragraph.slice(link.start, link.end);
        const id = `${contextLabel}-source-${paragraphIndex}-${link.start}-${link.links.map((item) => item.segmentIndex).join("-")}`;
        spans.push({ text, group: makeGroup(id, contextLabel, text, link.preview) });
        cursor = link.end;
      }
      if (cursor < paragraph.length) spans.push({ text: paragraph.slice(cursor) });
      return spans;
    });
  }

  const paragraphs: ReadingSpan[][] = [];
  let paragraph: ReadingSpan[] = [];
  annotation.segments.forEach((segment, index) => {
    const text = normalizeBookText(segment.text);
    if (segment.newParagraph && paragraph.length) {
      paragraphs.push(paragraph);
      paragraph = [];
    }
    if (!text.trim()) return;
    if (paragraph.length) paragraph.push({ text: " " });
    paragraph.push({
      text,
      group: segment.type === "preview"
        ? makeGroup(`${contextLabel}-segment-${index}`, contextLabel, text, segment.preview)
        : undefined,
    });
  });
  if (paragraph.length) paragraphs.push(paragraph);
  return paragraphs;
}

export function AnnotatedText({
  annotation,
  originalText,
  originalParagraphs,
  textStyle = "modern",
  contextLabel,
}: AnnotatedTextProps) {
  const { setPreviewSequence } = usePreviewBoard();
  const paragraphs = useMemo(
    () => buildReadingParagraphs(
      annotation, contextLabel, textStyle, getSourceParagraphs(originalText, originalParagraphs)
    ),
    [annotation, contextLabel, textStyle, originalText, originalParagraphs]
  );
  const sequence = useMemo(
    () => paragraphs.flatMap((paragraph) => paragraph.flatMap((span) => span.group ? [span.group] : [])),
    [paragraphs]
  );

  useEffect(() => {
    setPreviewSequence(sequence);
    return () => setPreviewSequence([]);
  }, [sequence, setPreviewSequence]);

  return (
    <div className="text-left leading-relaxed text-gray-600 dark:text-gray-300 space-y-4">
      {paragraphs.map((paragraph, pIndex) => {
        const fullText = paragraph.map((span) => span.text).join("");
        const runs = textRuns(fullText);
        let offset = 0;
        return (
          <p key={pIndex}>
            {paragraph.map((span, sIndex) => {
              const start = offset;
              offset += span.text.length;
              const end = offset;
              const content = runs.flatMap((run, rIndex) => {
                const from = Math.max(start, run.start);
                const to = Math.min(end, run.end);
                if (from >= to) return [];
                const raw = fullText.slice(from, to);
                const key = [pIndex, sIndex, rIndex].join("-");
                const text = textStyle === "modern" ? renderInlineNotation(raw, key) : raw;
                return [run.italic ? <em key={key}>{text}</em> : <Fragment key={key}>{text}</Fragment>];
              });
              return span.group ? (
                <ClickableNotation key={sIndex} group={span.group}>{content}</ClickableNotation>
              ) : (
                <Fragment key={sIndex}>{content}</Fragment>
              );
            })}
          </p>
        );
      })}
    </div>
  );
}
