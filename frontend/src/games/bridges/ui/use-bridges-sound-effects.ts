import blockedSoundUrl from "@/games/bridges/assets/sounds/blocked.flac";
import bridgeDoubledSoundUrl from "@/games/bridges/assets/sounds/bridge-doubled.flac";
import bridgePlacedSoundUrl from "@/games/bridges/assets/sounds/bridge-placed.flac";
import bridgeRemovedSoundUrl from "@/games/bridges/assets/sounds/bridge-removed.flac";
import clearedChordSoundUrl from "@/games/bridges/assets/sounds/cleared-chord.flac";
import type { BridgesEdgeNotice } from "@/games/bridges/play/use-bridges-play";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const bridgePlacedSound = defineSoundEffect(bridgePlacedSoundUrl);
const bridgeDoubledSound = defineSoundEffect(bridgeDoubledSoundUrl);
const bridgeRemovedSound = defineSoundEffect(bridgeRemovedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);

const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const bridgesSounds: readonly SoundEffect[] = [
  bridgePlacedSound,
  bridgeDoubledSound,
  bridgeRemovedSound,
  blockedSound,
  clearedChordSound,
];

const bridgeLandingSounds = {
  1: bridgePlacedSound,
  2: bridgeDoubledSound,
} as const satisfies Record<Exclude<BridgeCount, 0>, SoundEffect>;

export function getBridgeSound(
  previousCount: BridgeCount,
  count: BridgeCount,
): SoundEffect {
  if (count === 0 || count < previousCount) {
    return bridgeRemovedSound;
  }
  return bridgeLandingSounds[count];
}

/** 阻まれた操作は動きを減らす設定でも阻んだ橋を点けて見せるので鳴らす。 */
export function useBridgesSoundEffects(
  edgeNotice: BridgesEdgeNotice | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(bridgesSounds);
  useOperationSound(edgeNotice, function playEdgeNoticeSound(notice) {
    switch (notice.change) {
      case "changed":
        playSound(getBridgeSound(notice.previousCount, notice.count), {
          variation: REPEATED_SOUND_VARIATION,
        });
        return;
      case "blocked":
        playSound(blockedSound);
        return;
      case "undone":
        return;
    }
  });
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedChordSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearedChordSound);
      },
    },
  );
}
