import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import builtSoundUrl from "@/games/skyscrapers/assets/sounds/built.flac";
import clearedFinishSoundUrl from "@/games/skyscrapers/assets/sounds/cleared-finish.flac";
import demolishedSoundUrl from "@/games/skyscrapers/assets/sounds/demolished.flac";
import memoErasedSoundUrl from "@/games/skyscrapers/assets/sounds/memo-erased.flac";
import memoWrittenSoundUrl from "@/games/skyscrapers/assets/sounds/memo-written.flac";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { getBuildingTallness } from "@/games/skyscrapers/ui/board/building-geometry";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
  type SoundVariation,
} from "@/lib/audio/sound-effects";

const operationSounds = {
  built: defineSoundEffect(builtSoundUrl),
  demolished: defineSoundEffect(demolishedSoundUrl),
  "memo-written": defineSoundEffect(memoWrittenSoundUrl),
  "memo-erased": defineSoundEffect(memoErasedSoundUrl),
} as const satisfies Record<SkyscrapersOperation["type"], SoundEffect>;

const clearedFinishSound = defineSoundEffect(clearedFinishSoundUrl);

const skyscrapersSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearedFinishSound,
];

/** いちばん低いビルから、いちばん高いビルまでの音の高さの幅。 */
const BUILDING_PITCH_RANGE_SEMITONES = 5.5;

/** いちばん大きい街でも、1段の高さの差が揺らぎに埋もれない幅にする。 */
const BUILDING_SOUND_VARIATION: SoundVariation = {
  ...REPEATED_SOUND_VARIATION,
  pitchCents: 12,
};

function getSemitonesRate(semitones: number): number {
  return 2 ** (semitones / 12);
}

/** 高さの違いを音の重さでも伝えるため、高いビルほど低く鳴らす。 */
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
      playSound(clearedFinishSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      // 動きを減らす設定では、はじめから最後の姿を見せるので、待たずに鳴らす。
      playReducedMotionClearSound() {
        playSound(clearedFinishSound);
      },
    },
  );
}
