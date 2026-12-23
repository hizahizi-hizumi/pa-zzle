import { useEffect } from "react";

import type { PlayStartKey } from "@/features/records/play-attempt";
import { enterPlay } from "@/features/records/play-presence-storage";

export function usePlayPresence(
  { gameId, startedAt }: PlayStartKey,
  finished: boolean,
): void {
  useEffect(
    () => (finished ? undefined : enterPlay({ gameId, startedAt })),
    [gameId, startedAt, finished],
  );
}
