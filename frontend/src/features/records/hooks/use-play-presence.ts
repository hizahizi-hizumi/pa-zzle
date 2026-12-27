import type { PlayStartKey } from "@pa-zzle/shared/records/play-attempt";
import { useEffect } from "react";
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
