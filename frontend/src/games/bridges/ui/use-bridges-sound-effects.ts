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
import type { BridgesBoard } from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { getBridgeExtendMs } from "@/games/bridges/ui/board/bridge-extend";
import { getClearWaveTiming } from "@/games/bridges/ui/board/clear-wave";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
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

export function createClearedSoundLayers(
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
  originEdge: number | null = null,
): SoundLayer[] {
  const { depthStartMs, allLitMs } = getClearWaveTiming(
    board,
    bridges,
    originEdge,
  );
  const noteCount = Math.min(depthStartMs.length, clearedLightSounds.length);
  const lastDepth = depthStartMs.length - 1;
  return [
    ...clearedLightSounds
      .slice(0, noteCount)
      .map(function createLightLayer(sound, note): SoundLayer {
        const depth =
          noteCount === 1
            ? 0
            : Math.round((note * lastDepth) / (noteCount - 1));
        return { sound, offsetMs: depthStartMs[depth]! };
      }),
    { sound: clearedChordSound, offsetMs: allLitMs },
  ];
}

export function createBridgeSoundLayers(
  board: BridgesBoard,
  edge: number,
  count: BridgeCount,
): SoundLayer[] {
  if (count === 0) {
    return [{ sound: bridgeRemovedSound, offsetMs: 0 }];
  }
  const landing = bridgeLandingSounds[count];
  if (prefersReducedMotion()) {
    return [{ sound: landing, offsetMs: 0 }];
  }
  return [{ sound: landing, offsetMs: getBridgeExtendMs(board, edge) }];
}

function playReducedMotionClearSound() {
  playSound(clearedChordSound);
}

/** 阻まれた操作は動きを減らす設定でも阻んだ橋を点けて見せるので鳴らす。 */
export function useBridgesSoundEffects(
  edgeNotice: BridgesEdgeNotice | null,
  progress: GameProgress,
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
) {
  usePrepareSoundEffects(bridgesSounds);
  useOperationSound(edgeNotice, function playEdgeNoticeSound(notice) {
    switch (notice.change) {
      case "changed":
        playLayeredSound(
          createBridgeSoundLayers(board, notice.edge, notice.count),
          { variation: REPEATED_SOUND_VARIATION },
        );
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
      playLayeredSound(
        createClearedSoundLayers(
          board,
          bridges,
          edgeNotice?.change === "changed" ? edgeNotice.edge : null,
        ),
      );
    },
    { playReducedMotionClearSound },
  );
}
