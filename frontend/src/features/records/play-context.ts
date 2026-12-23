import { getClientId } from "@/features/records/client-id";
import type { PlayStartKey } from "@/features/records/play-attempt";
import { measureNotThinkingTimes } from "@/features/records/play-presence";
import { readPlayPresence } from "@/features/records/play-presence-storage";
import { buildRevision } from "@/lib/internal-diagnostics";

export type PlayContext = {
  clientId: string | null;
  appRevision: string | null;
  awayMs: number | null;
  howToPlayMs: number | null;
};

export function capturePlayContext(
  play: PlayStartKey,
  endedAt: number,
): PlayContext {
  const presence = readPlayPresence(play);
  const times = presence && measureNotThinkingTimes(presence, endedAt);
  return {
    clientId: getClientId(),
    appRevision: buildRevision,
    awayMs: times?.awayMs ?? null,
    howToPlayMs: times?.howToPlayMs ?? null,
  };
}
