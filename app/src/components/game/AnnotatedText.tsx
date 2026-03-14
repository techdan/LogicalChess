"use client";

import { ClickableNotation } from "./ClickableNotation";
import { HalfMoveAnnotation, AnnotationSegment } from "@/types/game";
import { normalizeBookText } from "@/lib/text";

type TextStyle = "modern" | "original";

interface AnnotatedTextProps {
  annotation: HalfMoveAnnotation;
  originalText?: string;
  textStyle?: TextStyle;
  contextLabel: string;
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
  annotation,
  originalText,
  textStyle = "modern",
  contextLabel,
}: AnnotatedTextProps) {
  // Helper to get the right text based on selected style
  const getText = (segment: AnnotationSegment) => {
    // For "original" style, show the original text
    if (textStyle === "original") {
      return normalizeBookText(segment.original || segment.text || "");
    }
    return normalizeBookText(segment.text || segment.original || "");
  };

  // If we have annotated segments, render them
  if (annotation?.segments && annotation.segments.length > 0) {
    // Group segments into paragraphs based on newParagraph flag
    const paragraphs: AnnotationSegment[][] = [];
    let currentParagraph: AnnotationSegment[] = [];

    annotation.segments.forEach((segment) => {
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

              if (segment.type === "preview" && text) {
                const previewId = `${contextLabel}-${pIndex}-${sIndex}`
                  .toLowerCase()
                  .replace(/[^a-z0-9-]+/g, "-");

                return (
                  <span key={sIndex}>
                    {needsSpace && " "}
                    <ClickableNotation
                      previewId={previewId}
                      preview={segment.preview}
                      triggerText={text}
                      contextLabel={contextLabel}
                      caption={segment.preview.items[0]?.title ?? text}
                    >
                      {parseItalics(text, `seg${pIndex}-${sIndex}`)}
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
  return (
    <div
      className="prose prose-sm max-w-none text-gray-600 dark:text-gray-300"
      dangerouslySetInnerHTML={{ __html: normalizeBookText(originalText || "") }}
    />
  );
}
