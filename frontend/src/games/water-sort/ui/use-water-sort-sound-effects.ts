import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import pourDrop1SoundUrl from "@/games/water-sort/assets/sounds/pour-drop-1.flac";
import pourDrop2SoundUrl from "@/games/water-sort/assets/sounds/pour-drop-2.flac";
import pourDrop3SoundUrl from "@/games/water-sort/assets/sounds/pour-drop-3.flac";
import rackChimeSoundUrl from "@/games/water-sort/assets/sounds/rack-chime.flac";
import stopperPopSoundUrl from "@/games/water-sort/assets/sounds/stopper-pop.flac";
import tubeLiftSoundUrl from "@/games/water-sort/assets/sounds/tube-lift.flac";
import tubeRattleSoundUrl from "@/games/water-sort/assets/sounds/tube-rattle.flac";
import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import {
  isCompleteWaterSortBottle,
  type WaterSortState,
} from "@/games/water-sort/puzzle/state";
import {
  CLEAR_FINALE_PUT_AWAY_STAGGER_MS,
  getClearFinaleGleamStartMs,
} from "@/games/water-sort/ui/board/clear-finale-timing";
import { getPouredSlotCount } from "@/games/water-sort/ui/board/pour/pour-animation";
import { getPourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

/** 細い流れが注ぎ先の液面に届く、短い水の音。続けて注いでも同じ音が並ばないよう、3つを順に使う。 */
const pourDropSounds = [
  defineSoundEffect(pourDrop1SoundUrl),
  defineSoundEffect(pourDrop2SoundUrl),
  defineSoundEffect(pourDrop3SoundUrl),
] as const;
/** ゴム栓が口に収まり、管が柔らかく鳴る音。 */
const stopperPopSound = defineSoundEffect(stopperPopSoundUrl);
/** 試験管立ての穴から試験管を抜く、ガラスと木の触れる音。クリアの後に、空の試験管を片付けるときに鳴らす。 */
const tubeLiftSound = defineSoundEffect(tubeLiftSoundUrl);
/** 注げない試験管が試験管立ての穴の中で木に当たる音。 */
const tubeRattleSound = defineSoundEffect(tubeRattleSoundUrl);
/** 栓をした試験管どうしが試験管立ての中で鳴り合う音。 */
const rackChimeSound = defineSoundEffect(rackChimeSoundUrl);

const waterSortSounds: readonly SoundEffect[] = [
  ...pourDropSounds,
  stopperPopSound,
  tubeLiftSound,
  tubeRattleSound,
  rackChimeSound,
];

/** 動きを減らす設定では注ぐ動きが無いので、注ぐ・栓をするを間を詰めて続けて鳴らす。 */
function getPourSoundDelayMs(pourMs: number, reducedDelayMs: number): number {
  return prefersReducedMotion() ? reducedDelayMs : pourMs;
}

/** 注ぎ終えた注ぎ先の液面が1〜4段のときの、注ぐ音の高さ（半音の数）。満ちるほど管の空洞が短くなり、響きが高くなる。 */
const pourDropSemitones = [0, 2, 4, 6] as const;

function getPourDropPlaybackRate(filledSlotCount: number): number {
  const semitones = pourDropSemitones[filledSlotCount - 1] ?? 0;
  return 2 ** (semitones / 12);
}

/** 栓の音の、栓が奥まで収まって管が鳴る所までの長さ。 */
const STOPPER_POP_SEATED_OFFSET_MS = 45;

function playOperationSound(operation: WaterSortOperation) {
  switch (operation.type) {
    case "invalid":
      // 動きを減らす設定でも、注げなかった試験管は一度暗くなって画面が変わるので、同じ音を鳴らす。
      playSound(tubeRattleSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "poured": {
      const timing = getPourTiming(getPouredSlotCount(operation));
      const destination =
        operation.stateAfter[operation.destinationBottleIndex] ?? [];
      const pourDropSound =
        pourDropSounds[operation.id % pourDropSounds.length] ??
        pourDropSounds[0];
      playSound(pourDropSound, {
        delayMs: getPourSoundDelayMs(timing.landStartMs, 60),
        variation: REPEATED_SOUND_VARIATION,
        playbackRate: getPourDropPlaybackRate(destination.length),
      });
      if (isCompleteWaterSortBottle(destination)) {
        playSealSound(
          operation.stateAfter,
          getPourSoundDelayMs(
            timing.stopperSeatedMs - STOPPER_POP_SEATED_OFFSET_MS,
            480,
          ),
        );
      }
      return;
    }
    // 注ぎ元を選ぶ・選ぶのをやめるのは、次の操作の対象を選ぶだけの操作なので鳴らさず、持ち上げと試験管ばさみの見た目だけで返す。
    default:
      return;
  }
}

/** そろった試験管の栓の音の高さ。長調の五音音階の段（半音の数）。 */
const sealSemitones = [0, 2, 4, 7, 9, 12] as const;

/**
 * そろった試験管の数が増えるほど、栓の音を高い段へ上げる。
 * 色が音階の段より多い盤面は、最後の1本が最も高い段になるよう、そろった割合で段を選ぶ。
 */
function getSealPlaybackRate(state: WaterSortState): number {
  const colorCount = new Set(state.flat()).size;
  const sealedCount = state.filter(isCompleteWaterSortBottle).length;
  const lastStep = sealSemitones.length - 1;
  const step =
    colorCount - 1 <= lastStep
      ? sealedCount - 1
      : Math.round(((sealedCount - 1) * lastStep) / (colorCount - 1));
  const semitones = sealSemitones[Math.min(lastStep, Math.max(0, step))] ?? 0;
  return 2 ** (semitones / 12);
}

function playSealSound(stateAfter: WaterSortState, delayMs: number) {
  playSound(stopperPopSound, {
    delayMs,
    playbackRate: getSealPlaybackRate(stateAfter),
  });
}

/** 最後の注ぎを終えてから、空の試験管を1本ずつ抜いて片付ける音と、栓をした列が鳴り合う音を、片付ける演出に合わせて鳴らす。 */
function playClearSound(clearingOperation: WaterSortOperation | null) {
  const isPoured = clearingOperation?.type === "poured";
  const emptyCount = isPoured
    ? clearingOperation.stateAfter.filter((contents) => contents.length === 0)
        .length
    : 0;
  const pourDurationMs = isPoured
    ? getPourTiming(getPouredSlotCount(clearingOperation)).durationMs
    : 0;
  for (let index = 0; index < emptyCount; index += 1) {
    playSound(tubeLiftSound, {
      delayMs: pourDurationMs + index * CLEAR_FINALE_PUT_AWAY_STAGGER_MS,
      volume: 0.55,
      playbackRate: 1 + index * 0.04,
    });
  }
  playSound(rackChimeSound, {
    delayMs: pourDurationMs + getClearFinaleGleamStartMs(emptyCount),
  });
}

/** 動きを減らす設定では、片付いた姿を見せている間に、栓をした列が鳴り合う音だけを鳴らす。 */
function playReducedMotionClearSound() {
  playSound(rackChimeSound, { delayMs: 500 });
}

export function useWaterSortSoundEffects(
  operation: WaterSortOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(waterSortSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSoundOfClearingMove() {
      playClearSound(operation);
    },
    { playReducedMotionClearSound },
  );
}

export const _private = { getPourDropPlaybackRate, getSealPlaybackRate };
