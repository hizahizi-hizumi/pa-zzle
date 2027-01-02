import blockedSoundUrl from "@/games/bridges/assets/sounds/blocked.flac";
import bridgeDoubledSoundUrl from "@/games/bridges/assets/sounds/bridge-doubled.flac";
import bridgePlacedSoundUrl from "@/games/bridges/assets/sounds/bridge-placed.flac";
import bridgeRemovedSoundUrl from "@/games/bridges/assets/sounds/bridge-removed.flac";
import clearedChordSoundUrl from "@/games/bridges/assets/sounds/cleared-chord.flac";
import clearedLight1SoundUrl from "@/games/bridges/assets/sounds/cleared-light-1.flac";
import clearedLight2SoundUrl from "@/games/bridges/assets/sounds/cleared-light-2.flac";
import clearedLight3SoundUrl from "@/games/bridges/assets/sounds/cleared-light-3.flac";
import clearedLight4SoundUrl from "@/games/bridges/assets/sounds/cleared-light-4.flac";
import clearedLight5SoundUrl from "@/games/bridges/assets/sounds/cleared-light-5.flac";
import type { BridgesEdgeNotice } from "@/games/bridges/play/use-bridges-play";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  RULE_CLEAR_END_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
  RULE_STEP_MS,
} from "@/games/rule-motion";
import {
  defineSoundEffect,
  playLayeredSound,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
  type SoundLayer,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const bridgePlacedSound = defineSoundEffect(bridgePlacedSoundUrl);
const bridgeDoubledSound = defineSoundEffect(bridgeDoubledSoundUrl);
const bridgeRemovedSound = defineSoundEffect(bridgeRemovedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);

const clearedLightSounds = [
  clearedLight1SoundUrl,
  clearedLight2SoundUrl,
  clearedLight3SoundUrl,
  clearedLight4SoundUrl,
  clearedLight5SoundUrl,
].map(defineSoundEffect);

const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const bridgesSounds: readonly SoundEffect[] = [
  bridgePlacedSound,
  bridgeDoubledSound,
  bridgeRemovedSound,
  blockedSound,
  ...clearedLightSounds,
  clearedChordSound,
];

const bridgeLandingSounds = {
  1: bridgePlacedSound,
  2: bridgeDoubledSound,
} as const satisfies Record<Exclude<BridgeCount, 0>, SoundEffect>;

/** 境目が盤を通る間に音階を等しい間隔で上がり、通り終えたときに和音を鳴らす。 */
export function createClearedSoundLayers(): SoundLayer[] {
  return [
    ...clearedLightSounds.map(
      function createLightLayer(sound, note): SoundLayer {
        return {
          sound,
          offsetMs:
            RULE_CLEAR_LEAD_MS +
            (note * RULE_CLEAR_MS) / clearedLightSounds.length,
        };
      },
    ),
    { sound: clearedChordSound, offsetMs: RULE_CLEAR_END_MS },
  ];
}

export function createBridgeSoundLayers(count: BridgeCount): SoundLayer[] {
  if (count === 0) {
    return [{ sound: bridgeRemovedSound, offsetMs: 0 }];
  }
  return [
    {
      sound: bridgeLandingSounds[count],
      offsetMs: prefersReducedMotion() ? 0 : RULE_STEP_MS,
    },
  ];
}

function playReducedMotionClearSound() {
  playSound(clearedChordSound);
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
        playLayeredSound(createBridgeSoundLayers(notice.count), {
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
      playLayeredSound(createClearedSoundLayers());
    },
    { playReducedMotionClearSound },
  );
}
