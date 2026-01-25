"use client";

import { useGame } from "@/context/GameContext";

export function MoveList() {
  const { state, dispatch } = useGame();
  const { game, currentMoveIndex } = state;

  let halfMoveIndex = -1;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
        <h3 className="font-semibold text-gray-900">Moves</h3>
      </div>
      <div className="max-h-[300px] overflow-y-auto p-2">
        <table className="w-full text-sm">
          <tbody>
            {game.moves.map((move) => {
              const whiteIndex = move.white ? ++halfMoveIndex : null;
              const blackIndex = move.black ? ++halfMoveIndex : null;

              return (
                <tr key={move.moveNumber} className="hover:bg-gray-50">
                  <td className="w-8 text-gray-500 font-mono text-right pr-2 py-1">
                    {move.moveNumber}.
                  </td>
                  <td className="w-1/2 py-1">
                    {move.white && (
                      <MoveButton
                        san={move.white.san}
                        isActive={currentMoveIndex === whiteIndex}
                        onClick={() =>
                          dispatch({ type: "GO_TO_MOVE", index: whiteIndex! })
                        }
                      />
                    )}
                  </td>
                  <td className="w-1/2 py-1">
                    {move.black && (
                      <MoveButton
                        san={move.black.san}
                        isActive={currentMoveIndex === blackIndex}
                        onClick={() =>
                          dispatch({ type: "GO_TO_MOVE", index: blackIndex! })
                        }
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MoveButton({
  san,
  isActive,
  onClick,
}: {
  san: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-2 py-1 rounded font-mono text-left w-full transition-colors ${
        isActive
          ? "bg-amber-100 text-amber-900 font-semibold"
          : "hover:bg-gray-100 text-gray-700"
      }`}
    >
      {san}
    </button>
  );
}
