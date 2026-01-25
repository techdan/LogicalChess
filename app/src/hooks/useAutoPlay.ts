"use client";

import { useEffect } from "react";
import { useGame } from "@/context/GameContext";

const AUTO_PLAY_INTERVAL = 2000; // 2 seconds between moves

export function useAutoPlay() {
  const { state, dispatch } = useGame();
  const { isPlaying } = state;

  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      dispatch({ type: "NEXT_MOVE" });
    }, AUTO_PLAY_INTERVAL);

    return () => clearInterval(interval);
  }, [isPlaying, dispatch]);
}
