"use client";

import { useEffect, useMemo } from "react";
import { ClickableNotation } from "./ClickableNotation";
import { HalfMoveAnnotation, AnnotationSegment, PreviewPayload } from "@/types/game";
import { normalizeBookText } from "@/lib/text";
import { usePreviewBoard, type PreviewGroup } from "@/context/PreviewBoardContext";

export type TextStyle = "modern" | "original";

export interface AnnotationParagraph {
  id: string;
  paragraphIndex: number;
  segments: AnnotationSegment[];
}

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

    if (lastIndex < startIndex) {
      nodes.push(text.slice(lastIndex, startIndex));
    }

    nodes.push(
      <span key={`${keyPrefix}-n${startIndex}`} className="font-medium">
        {candidate}
        <span className="opacity-75"> ({gloss})</span>
      </span>
    );

    lastIndex = endIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
}

// Parse *italics* in text and return React nodes
function parseItalics(
  text: string,
  keyPrefix: string,
  enableNotationGloss: boolean
): React.ReactNode[] {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.flatMap((part, i) => {
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={`${keyPrefix}-i${i}`}>
          {enableNotationGloss
            ? renderInlineNotation(part.slice(1, -1), `${keyPrefix}-i${i}`)
            : part.slice(1, -1)}
        </em>
      );
    }
    return enableNotationGloss ? renderInlineNotation(part, `${keyPrefix}-t${i}`) : part;
  });
}

function getSegmentText(segment: AnnotationSegment, textStyle: TextStyle) {
  if (textStyle === "original") {
    return normalizeBookText(segment.original || segment.text || "");
  }
  return normalizeBookText(segment.text);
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
  caption: string;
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
  const items = links.flatMap((link) => link.segment.preview.items);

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
          caption: preview.items[0]?.title ?? "",
        });
        return;
      }

      previousGroup.links.push(link);
      previousGroup.start = Math.min(previousGroup.start, link.start);
      previousGroup.end = Math.max(previousGroup.end, link.end);
      previousGroup.preview = combinePreviewPayload(previousGroup.links);
      previousGroup.caption = previousGroup.preview.items[0]?.title ?? "";
    });

    groupsByParagraph.set(paragraphIndex, groups);
  });

  return groupsByParagraph;
}

export function buildAnnotationParagraphs(annotation: HalfMoveAnnotation): AnnotationParagraph[] {
  const paragraphs: AnnotationSegment[][] = [];
  let currentParagraph: AnnotationSegment[] = [];
  const visibleSegments = annotation.segments.filter((segment) => normalizeBookText(segment.text).trim().length > 0);

  visibleSegments.forEach((segment) => {
    if (segment.newParagraph && currentParagraph.length > 0) {
      paragraphs.push(currentParagraph);
      currentParagraph = [segment];
    } else {
      currentParagraph.push(segment);
    }
  });

  if (currentParagraph.length > 0) {
    paragraphs.push(currentParagraph);
  }

  return paragraphs.map((segments, paragraphIndex) => ({
    id: `paragraph-${paragraphIndex}`,
    paragraphIndex,
    segments,
  }));
}

function slugifyPreviewId(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
}

// Mirrors the preview IDs that AnnotatedParagraph (Modern) and
// OriginalParagraph (Original) construct when they render ClickableNotation.
// Returning groups in render order lets keyboard navigation walk them.
function computePreviewSequence(
  annotation: HalfMoveAnnotation,
  contextLabel: string,
  textStyle: TextStyle,
  sourceParagraphs: string[]
): PreviewGroup[] {
  const groups: PreviewGroup[] = [];

  if (textStyle === "original" && sourceParagraphs.length > 0) {
    const linkMap = buildSourceLinks(annotation);
    const sortedParagraphIndexes = Array.from(linkMap.keys()).sort((a, b) => a - b);
    for (const paragraphIndex of sortedParagraphIndexes) {
      const linkGroups = linkMap.get(paragraphIndex) ?? [];
      for (const link of linkGroups) {
        const text = sourceParagraphs[paragraphIndex]?.slice(link.start, link.end) ?? link.caption;
        const previewId = slugifyPreviewId(
          `${contextLabel}-source-${paragraphIndex}-${link.start}-${link.links
            .map((item) => item.segmentIndex)
            .join("-")}`
        );
        groups.push({
          id: previewId,
          contextLabel,
          triggerText: text || link.caption,
          payload: link.preview,
        });
      }
    }
    return groups;
  }

  // Modern view (default): walk visible paragraphs and their preview segments
  // in order, matching AnnotatedParagraph's render.
  const paragraphs = buildAnnotationParagraphs(annotation);
  paragraphs.forEach((paragraph) => {
    paragraph.segments.forEach((segment, sIndex) => {
      if (segment.type !== "preview") return;
      const text = normalizeBookText(segment.text);
      if (!text) return;
      const previewId = slugifyPreviewId(
        `${contextLabel}-${paragraph.paragraphIndex}-${sIndex}`
      );
      groups.push({
        id: previewId,
        contextLabel,
        triggerText: text,
        payload: segment.preview,
      });
    });
  });
  return groups;
}

export function AnnotatedParagraph({
  paragraph,
  textStyle,
  contextLabel,
}: {
  paragraph: AnnotationParagraph;
  textStyle: TextStyle;
  contextLabel: string;
}) {
  return (
    <p>
      {paragraph.segments.map((segment, sIndex) => {
        const text = getSegmentText(segment, textStyle);
        const previousSegment = paragraph.segments[sIndex - 1];
        const needsSpace = sIndex > 0;
        const needsPreviewBreak = previousSegment?.type === "preview" && segment.type === "preview";
        const prefix = needsPreviewBreak ? (
          <>
            <br />
            <br />
          </>
        ) : needsSpace ? (
          " "
        ) : null;
        const renderedText = parseItalics(
          text,
          `seg${paragraph.paragraphIndex}-${sIndex}`,
          textStyle === "modern"
        );

        if (segment.type === "text" && text) {
          return (
            <span key={sIndex}>
              {prefix}
              {renderedText}
            </span>
          );
        }

        if (segment.type === "preview" && text) {
          const previewId = `${contextLabel}-${paragraph.paragraphIndex}-${sIndex}`
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, "-");

          return (
            <span key={sIndex}>
              {prefix}
              <ClickableNotation
                previewId={previewId}
                preview={segment.preview}
                triggerText={text}
                contextLabel={contextLabel}
                caption={segment.preview.items[0]?.title ?? text}
              >
                {renderedText}
              </ClickableNotation>
            </span>
          );
        }

        return null;
      })}
    </p>
  );
}

function OriginalParagraph({
  paragraph,
  paragraphIndex,
  links,
  contextLabel,
}: {
  paragraph: string;
  paragraphIndex: number;
  links: SourceLinkGroup[];
  contextLabel: string;
}) {
  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  links.forEach((link) => {
    if (link.start > cursor) {
      nodes.push(
        <span key={`text-${cursor}`}>
          {parseItalics(paragraph.slice(cursor, link.start), `original-${paragraphIndex}-${cursor}`, false)}
        </span>
      );
    }

    const text = paragraph.slice(link.start, link.end);
    const previewId = `${contextLabel}-source-${paragraphIndex}-${link.start}-${link.links
      .map((item) => item.segmentIndex)
      .join("-")}`
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-");

    nodes.push(
      <ClickableNotation
        key={`link-${link.start}-${link.end}-${link.links.map((item) => item.segmentIndex).join("-")}`}
        previewId={previewId}
        preview={link.preview}
        triggerText={text}
        contextLabel={contextLabel}
        caption={link.caption || text}
      >
        {parseItalics(text, `original-${paragraphIndex}-${link.start}-link`, false)}
      </ClickableNotation>
    );

    cursor = link.end;
  });

  if (cursor < paragraph.length) {
    nodes.push(
      <span key={`text-${cursor}`}>
        {parseItalics(paragraph.slice(cursor), `original-${paragraphIndex}-${cursor}`, false)}
      </span>
    );
  }

  return <p>{nodes}</p>;
}

export function AnnotatedText({
  annotation,
  originalText,
  originalParagraphs,
  textStyle = "modern",
  contextLabel,
}: AnnotatedTextProps) {
  const { setPreviewSequence } = usePreviewBoard();

  const sourceParagraphsForSequence = useMemo(
    () => getSourceParagraphs(originalText, originalParagraphs),
    [originalText, originalParagraphs]
  );

  const sequence = useMemo(
    () =>
      annotation
        ? computePreviewSequence(annotation, contextLabel, textStyle, sourceParagraphsForSequence)
        : [],
    [annotation, contextLabel, textStyle, sourceParagraphsForSequence]
  );

  useEffect(() => {
    setPreviewSequence(sequence);
    return () => {
      // Clear on unmount so navigation never acts on a stale sequence
      // when the panel switches to a placeholder view. On normal updates
      // React batches this cleanup with the next effect call, so the
      // intermediate empty state isn't observable.
      setPreviewSequence([]);
    };
  }, [sequence, setPreviewSequence]);

  if (textStyle === "original") {
    const paragraphs = getSourceParagraphs(originalText, originalParagraphs);

    if (paragraphs.length > 0) {
      const sourceLinks = buildSourceLinks(annotation);

      return (
        <div className="text-left leading-relaxed text-gray-600 dark:text-gray-300 space-y-4">
          {paragraphs.map((paragraph, index) => (
            <OriginalParagraph
              key={index}
              paragraph={paragraph}
              paragraphIndex={index}
              links={sourceLinks.get(index) ?? []}
              contextLabel={contextLabel}
            />
          ))}
        </div>
      );
    }
  }

  if (annotation?.segments && annotation.segments.length > 0) {
    const paragraphs = buildAnnotationParagraphs(annotation);

    return (
      <div className="text-gray-600 dark:text-gray-300 leading-relaxed text-left space-y-4">
        {paragraphs.map((paragraph) => (
          <AnnotatedParagraph
            key={paragraph.id}
            paragraph={paragraph}
            textStyle={textStyle}
            contextLabel={contextLabel}
          />
        ))}
      </div>
    );
  }

  // Fallback to plain text if no annotations
  return originalText ? (
    <div className="text-left leading-relaxed text-gray-600 dark:text-gray-300">
      <p>{parseItalics(normalizeBookText(originalText), "fallback-original", false)}</p>
    </div>
  ) : null;
}
