import type { PlayStartKey } from "@pa-zzle/shared/records/play-attempt";
import type { PlayContext } from "@pa-zzle/shared/records/play-record";
import { getClientId } from "@/features/records/client-id";
import { measureNotThinkingTimes } from "@/features/records/play-presence";
import { readPlayPresence } from "@/features/records/play-presence-storage";
import { buildRevision } from "@/lib/internal-diagnostics";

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
