"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useGame } from "@/context/GameContext";

export function ExplanationPanel() {
  const { state, dispatch, currentHalfMove } = useGame();
  const { showFullExplanation, currentMoveIndex } = state;

  if (currentMoveIndex === -1 || !currentHalfMove) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <p className="text-gray-500 text-center">
          Click a move or use the controls to view explanations
        </p>
      </div>
    );
  }

  const { explanation, san } = currentHalfMove;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
        <h3 className="font-semibold text-gray-900 font-mono text-lg">
          {san}
        </h3>
      </div>

      <div className="p-4 space-y-4">
        {/* AI Summary */}
        <div>
          <p className="text-gray-700 leading-relaxed">{explanation.summary}</p>
        </div>

        {/* Key Principles */}
        {explanation.keyPrinciples.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {explanation.keyPrinciples.map((principle, index) => (
              <span
                key={index}
                className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800"
              >
                {principle}
              </span>
            ))}
          </div>
        )}

        {/* Toggle for full explanation */}
        <button
          onClick={() => dispatch({ type: "TOGGLE_EXPLANATION" })}
          className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition-colors"
        >
          {showFullExplanation ? (
            <>
              <ChevronUp className="w-4 h-4" />
              Hide full explanation
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" />
              Show full explanation
            </>
          )}
        </button>

        {/* Full Original Text */}
        {showFullExplanation && (
          <div
            className="prose prose-sm max-w-none pt-4 border-t border-gray-200 text-gray-600"
            dangerouslySetInnerHTML={{ __html: explanation.original }}
          />
        )}
      </div>
    </div>
  );
}
