import { useEffect } from "react";

import { enterHowToPlay } from "@/features/records/play-presence-storage";

export function useHowToPlayPresence(gameId: string): void {
  useEffect(() => enterHowToPlay(gameId), [gameId]);
}
