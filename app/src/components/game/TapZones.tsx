"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useGameNavigation } from "@/hooks/useGameNavigation";

/**
 * Main-content-height left/right tap zones flanking the main content. On iPad and
 * other touch devices these provide the same navigation as the left/right
 * arrow keys (preview-walk with move transitions at the boundary).
 *
 * Hidden below the md breakpoint — narrow viewports have no margin space,
 * and the chess board already exposes a swipe gesture for the same intent.
 *
 * Visual: a faint chevron centered in each wing, slightly more visible on
 * hover/active. The zones themselves are invisible.
 */
export function TapZones() {
  const { goNext, goPrevious } = useGameNavigation();

  const baseClasses =
    "absolute top-0 bottom-0 z-30 hidden cursor-pointer items-center justify-center " +
    "bg-transparent text-slate-400/30 transition-all " +
    "hover:bg-slate-900/[0.03] hover:text-slate-500/60 " +
    "active:bg-slate-900/[0.07] active:text-slate-600/80 " +
    "dark:text-slate-500/40 dark:hover:bg-slate-50/[0.04] dark:hover:text-slate-300/60 " +
    "md:flex";

  return (
    <>
      <button
        type="button"
        onClick={goPrevious}
        aria-label="Previous preview or move"
        tabIndex={-1}
        className={`${baseClasses} lc-tap-zone-previous left-0 w-[max(48px,calc((100vw-1280px)/2))]`}
      >
        <ChevronLeft className="h-8 w-8" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={goNext}
        aria-label="Next preview or move"
        tabIndex={-1}
        className={`${baseClasses} lc-tap-zone-next right-0 w-[max(48px,calc((100vw-1280px)/2))]`}
      >
        <ChevronRight className="h-8 w-8" aria-hidden="true" />
      </button>
    </>
  );
}
