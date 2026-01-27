"use client";

import { ClickableNotation } from "./ClickableNotation";
import { AnnotatedExplanation, AlternativeAnalysis } from "@/types/game";

type TextStyle = "original" | "claude" | "codex";

interface AnnotatedTextProps {
  annotated: AnnotatedExplanation;
  originalText?: string;
  textStyle?: TextStyle;  // "original" | "claude" | "codex"
  // Legacy props for backward compat:
  showOriginal?: boolean;
  alternatives?: AlternativeAnalysis[];
}

// Parse *italics* in text and return React nodes
function parseItalics(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={`${keyPrefix}-i${i}`}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function AnnotatedText({
  annotated,
  originalText,
  textStyle = "claude",
  showOriginal = false,
}: AnnotatedTextProps) {
  // Helper to get the right text based on selected style
  const getText = (segment: {
    text?: string;
    original?: string;
    modern?: string;
    claude?: string;
    codex?: string;
  }) => {
    // New style selection (claude/codex/original)
    if (textStyle === "original") {
      return segment.original || segment.text || "";
    }
    if (textStyle === "claude") {
      return segment.claude || segment.modern || segment.original || segment.text || "";
    }
    if (textStyle === "codex") {
      return segment.codex || segment.modern || segment.original || segment.text || "";
    }

    // Legacy fallback for showOriginal prop
    if (segment.original || segment.modern || segment.claude || segment.codex) {
      return showOriginal
        ? (segment.original || segment.modern || segment.claude || segment.codex || "")
        : (segment.claude || segment.codex || segment.modern || segment.original || "");
    }

    // Legacy: fall back to single text field
    return segment.text || "";
  };

  // If we have annotated segments, render them
  if (annotated?.segments && annotated.segments.length > 0) {
    // Group segments into paragraphs based on newParagraph flag
    const paragraphs: typeof annotated.segments[][] = [];
    let currentParagraph: typeof annotated.segments = [];

    annotated.segments.forEach((segment) => {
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

    // Render each paragraph
    return (
      <div className="text-gray-600 dark:text-gray-300 leading-relaxed text-left space-y-4">
        {paragraphs.map((paragraphSegments, pIndex) => (
          <p key={pIndex}>
            {paragraphSegments.map((segment, sIndex) => {
              const text = getText(segment);

              // Add space before segment if not the first in this paragraph
              const needsSpace = sIndex > 0;

              // Plain text segment - render inline
              if (segment.type === "text" && text) {
                return (
                  <span key={sIndex}>
                    {needsSpace && " "}
                    {parseItalics(text, `seg${pIndex}-${sIndex}`)}
                  </span>
                );
              }

              // Clickable text that shows a board when clicked - render inline
              if (segment.type === "clickable" && text && segment.board) {
                return (
                  <span key={sIndex}>
                    {needsSpace && " "}
                    <ClickableNotation
                      fen={segment.board.fen}
                      highlights={segment.board.highlights}
                      arrows={segment.board.arrows}
                      caption={segment.board.description}
                    >
                      {parseItalics(text, `seg${pIndex}-${sIndex}`)}
                    </ClickableNotation>
                  </span>
                );
              }

              // Legacy "board" type - render as clickable with bracket notation
              if (segment.type === "board" && segment.board) {
                return (
                  <span key={sIndex}>
                    {needsSpace && " "}
                    <ClickableNotation
                      fen={segment.board.fen}
                      highlights={segment.board.highlights}
                      arrows={segment.board.arrows}
                      caption={segment.board.description}
                    >
                      [View: {segment.board.description}]
                    </ClickableNotation>
                  </span>
                );
              }

              return null;
            })}
          </p>
        ))}
      </div>
    );
  }

  // Fallback to plain text if no annotations
  const textToShow = showOriginal ? originalText : originalText;
  return (
    <div
      className="prose prose-sm max-w-none text-gray-600"
      dangerouslySetInnerHTML={{ __html: textToShow || "" }}
    />
  );
}
