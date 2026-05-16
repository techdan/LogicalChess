"use client";

import { startTransition, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HalfMoveAnnotation } from "@/types/game";
import {
  AnnotatedParagraph,
  AnnotationParagraph,
  buildAnnotationParagraphs,
  TextStyle,
} from "./AnnotatedText";

const FALLBACK_CONTENT_HEIGHT = 360;

function paginateParagraphs(
  paragraphs: AnnotationParagraph[],
  heights: number[],
  pageHeight: number
) {
  if (paragraphs.length === 0 || heights.length !== paragraphs.length || pageHeight <= 0) {
    return { pages: [paragraphs], pageHeights: [0] };
  }

  const pages: AnnotationParagraph[][] = [];
  const pageHeights: number[] = [];
  let currentPage: AnnotationParagraph[] = [];
  let currentHeight = 0;

  paragraphs.forEach((paragraph, index) => {
    const paragraphHeight = heights[index] ?? 0;
    const nextHeight = currentHeight + paragraphHeight;

    if (currentPage.length > 0 && nextHeight > pageHeight) {
      pages.push(currentPage);
      pageHeights.push(currentHeight);
      currentPage = [paragraph];
      currentHeight = paragraphHeight;
      return;
    }

    currentPage.push(paragraph);
    currentHeight = nextHeight;
  });

  if (currentPage.length > 0) {
    pages.push(currentPage);
    pageHeights.push(currentHeight);
  }

  return { pages, pageHeights };
}

export function PaginatedAnnotatedText({
  annotation,
  textStyle,
  contextLabel,
  pageHeight,
}: {
  annotation: HalfMoveAnnotation;
  textStyle: TextStyle;
  contextLabel: string;
  pageHeight: number | null;
}) {
  const paragraphs = useMemo(() => buildAnnotationParagraphs(annotation), [annotation]);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [measureWidth, setMeasureWidth] = useState(0);
  const [pages, setPages] = useState<AnnotationParagraph[][]>(() =>
    paragraphs.length > 0 ? [paragraphs] : []
  );
  const [pageHeights, setPageHeights] = useState<number[]>([]);
  const [pageIndex, setPageIndex] = useState(0);

  useLayoutEffect(() => {
    if (!contentRef.current) {
      return;
    }

    const updateWidth = () => {
      setMeasureWidth(contentRef.current?.clientWidth ?? 0);
    };

    updateWidth();

    const observer = new ResizeObserver(() => updateWidth());
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!measureRef.current || measureWidth === 0) {
      return;
    }

    const paragraphNodes = Array.from(
      measureRef.current.querySelectorAll<HTMLElement>("[data-measure-paragraph='true']")
    );

    if (paragraphNodes.length !== paragraphs.length) {
      return;
    }

    const paragraphHeights = paragraphNodes.map((node) => Math.ceil(node.getBoundingClientRect().height));
    const nextPageHeight = pageHeight ?? FALLBACK_CONTENT_HEIGHT;
    const nextPages = paginateParagraphs(paragraphs, paragraphHeights, nextPageHeight);

    startTransition(() => {
      setPages(nextPages.pages);
      setPageHeights(nextPages.pageHeights);
    });
  }, [paragraphs, measureWidth, pageHeight, textStyle, contextLabel]);

  const safePageIndex = Math.min(pageIndex, Math.max(pages.length - 1, 0));
  const activePage = pages[safePageIndex] ?? [];
  const stableHeight =
    pageHeights.length > 0 && pageHeight
      ? Math.min(pageHeight, Math.max(...pageHeights))
      : undefined;

  return (
    <>
      <div
        ref={contentRef}
        className="space-y-4 text-left leading-relaxed text-gray-600 dark:text-gray-300"
        style={stableHeight ? { minHeight: `${stableHeight}px` } : undefined}
      >
        {activePage.map((paragraph) => (
          <AnnotatedParagraph
            key={paragraph.id}
            paragraph={paragraph}
            textStyle={textStyle}
            contextLabel={contextLabel}
          />
        ))}
      </div>

      {pages.length > 1 ? (
        <div className="flex items-center justify-between gap-3 border-t border-gray-200 pt-3 dark:border-gray-700">
          <button
            type="button"
            onClick={() => setPageIndex((current) => Math.max(0, current - 1))}
            disabled={safePageIndex === 0}
            className="cursor-pointer rounded-md border border-gray-200 px-3 py-1.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:pointer-events-none disabled:opacity-40 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            Previous
          </button>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Page {safePageIndex + 1} of {pages.length}
          </p>
          <button
            type="button"
            onClick={() => setPageIndex((current) => Math.min(pages.length - 1, current + 1))}
            disabled={safePageIndex === pages.length - 1}
            className="cursor-pointer rounded-md border border-gray-200 px-3 py-1.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:pointer-events-none disabled:opacity-40 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            Next
          </button>
        </div>
      ) : null}

      <div
        ref={measureRef}
        className="pointer-events-none fixed left-[-9999px] top-0 invisible"
        style={{ width: measureWidth || undefined }}
        aria-hidden="true"
      >
        <div className="space-y-4 text-left leading-relaxed text-gray-600 dark:text-gray-300">
          {paragraphs.map((paragraph) => (
            <div key={`measure-${paragraph.id}`} data-measure-paragraph="true">
              <AnnotatedParagraph
                paragraph={paragraph}
                textStyle={textStyle}
                contextLabel={contextLabel}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
