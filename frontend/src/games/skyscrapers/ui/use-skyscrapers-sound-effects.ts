import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import builtSoundUrl from "@/games/skyscrapers/assets/sounds/built.flac";
import clearedFinishSoundUrl from "@/games/skyscrapers/assets/sounds/cleared-finish.flac";
import clearedFloorSoundUrl from "@/games/skyscrapers/assets/sounds/cleared-floor.flac";
import demolishedSoundUrl from "@/games/skyscrapers/assets/sounds/demolished.flac";
import memoErasedSoundUrl from "@/games/skyscrapers/assets/sounds/memo-erased.flac";
import memoWrittenSoundUrl from "@/games/skyscrapers/assets/sounds/memo-written.flac";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { BUILDING_LANDING_MS } from "@/games/skyscrapers/ui/board/building-animation";
import { getBuildingTallness } from "@/games/skyscrapers/ui/board/building-geometry";
import {
  getClearFinishOffsetMs,
  getClearFloorOffsetMs,
} from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
  type SoundVariation,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const operationSounds = {
  built: defineSoundEffect(builtSoundUrl),
  demolished: defineSoundEffect(demolishedSoundUrl),
  "memo-written": defineSoundEffect(memoWrittenSoundUrl),
  "memo-erased": defineSoundEffect(memoErasedSoundUrl),
} as const satisfies Record<SkyscrapersOperation["type"], SoundEffect>;

const clearedFloorSound = defineSoundEffect(clearedFloorSoundUrl);
const clearedFinishSound = defineSoundEffect(clearedFinishSoundUrl);

const skyscrapersSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearedFloorSound,
  clearedFinishSound,
];

/** いちばん低いビルから、いちばん高いビルまでの音の高さの幅。 */
const BUILDING_PITCH_RANGE_SEMITONES = 5.5;

/** いちばん大きい街でも、1段の高さの差が揺らぎに埋もれない幅にする。 */
const BUILDING_SOUND_VARIATION: SoundVariation = {
  ...REPEATED_SOUND_VARIATION,
  pitchCents: 12,
};

/** ソから始めて和音の音を上がり、どの階数で終えても仕上げの和音へつながる。 */
const clearedFloorSemitones = [-5, 0, 4, 7, 9, 12, 16] as const;

function getSemitonesRate(semitones: number): number {
  return 2 ** (semitones / 12);
}

/** 高いビルほど大きな木のブロックなので、低く鳴る。 */
function getBuildingPlaybackRate(size: number, height: number): number {
  return getSemitonesRate(
    (0.5 - getBuildingTallness(size, height)) * BUILDING_PITCH_RANGE_SEMITONES,
  );
}

function playOperationSound(operation: SkyscrapersOperation, size: number) {
  if (operation.silent) {
    return;
  }
  const sound = operationSounds[operation.type];
  switch (operation.type) {
    case "built":
    case "demolished":
      playSound(sound, {
        delayMs:
          operation.type === "built" && !prefersReducedMotion()
            ? BUILDING_LANDING_MS
            : 0,
        playbackRate: getBuildingPlaybackRate(size, operation.buildingHeight),
        variation: BUILDING_SOUND_VARIATION,
      });
      return;
    case "memo-written":
    case "memo-erased":
      playSound(sound, { variation: REPEATED_SOUND_VARIATION });
      return;
  }
}

export function useSkyscrapersSoundEffects(
  operation: SkyscrapersOperation | null,
  progress: GameProgress,
  size: number,
): void {
  usePrepareSoundEffects(skyscrapersSounds);
  useOperationSound(operation, function playSkyscrapersOperationSound(played) {
    playOperationSound(played, size);
  });
  useClearSound(
    progress,
    function playClearSound() {
      for (const [floor, semitones] of clearedFloorSemitones
        .slice(0, size)
        .entries()) {
        playSound(clearedFloorSound, {
          delayMs: getClearFloorOffsetMs(floor),
          playbackRate: getSemitonesRate(semitones),
        });
      }
      playSound(clearedFinishSound, { delayMs: getClearFinishOffsetMs(size) });
    },
    {
      // 動きを減らす設定では、明かりのともった街をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playSound(clearedFinishSound);
      },
    },
  );
}
