"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useGameNavigation } from "@/hooks/useGameNavigation";

/** Reserved side gutters: large tap targets without covering text or controls. */
export function TapZones() {
  const { goNext, goPrevious, canGoNext, canGoPrevious, nextLabel, previousLabel } = useGameNavigation();
  return <>
    <button type="button" onClick={goPrevious} disabled={!canGoPrevious}
      aria-label="Previous reading step" title={previousLabel} className="lc-tap-zone lc-tap-zone-previous">
      <ChevronLeft size={23} aria-hidden="true" />
    </button>
    <button type="button" onClick={goNext} disabled={!canGoNext}
      aria-label="Next reading step" title={nextLabel} className="lc-tap-zone lc-tap-zone-next">
      <ChevronRight size={23} aria-hidden="true" />
    </button>
  </>;
}
