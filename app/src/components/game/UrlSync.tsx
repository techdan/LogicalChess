"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useGame } from "@/context/GameContext";

export function UrlSync() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state } = useGame();

  const { game, currentMoveIndex } = state;

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("game", String(game.id));
    params.set("move", String(currentMoveIndex));

    const next = `?${params.toString()}`;
    const current = `?${searchParams.toString()}`;

    if (next !== current) {
      router.replace(next, { scroll: false });
    }
  }, [currentMoveIndex, game.id, router, searchParams]);

  return null;
}

