import { useRef } from "react";

import clearedFinishSoundUrl from "@/games/nurikabe/assets/sounds/cleared-finish.flac";
import clearedStepSoundUrl from "@/games/nurikabe/assets/sounds/cleared-step.flac";
import clueRejectedSoundUrl from "@/games/nurikabe/assets/sounds/clue-rejected.flac";
import emptiedSoundUrl from "@/games/nurikabe/assets/sounds/emptied.flac";
import islandMarkedSoundUrl from "@/games/nurikabe/assets/sounds/island-marked.flac";
import seaPainted1SoundUrl from "@/games/nurikabe/assets/sounds/sea-painted-1.flac";
import seaPainted2SoundUrl from "@/games/nurikabe/assets/sounds/sea-painted-2.flac";
import type { NurikabeOperation } from "@/games/nurikabe/play/use-nurikabe-play";
import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
import { getNurikabeClearWavePeakDelayMs } from "@/games/nurikabe/ui/board/clear/clear-wave-timing";
import { listSeaWaveSteps } from "@/games/nurikabe/ui/board/clear/sea-wave";
import type { GameProgress } from "@/games/play";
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
import { prefersReducedMotion } from "@/lib/motion";

/** 海を塗る音は1局で何十回も続けて鳴るので、2つのテイクを交互に鳴らす。 */
const seaPaintedSounds = [
  defineSoundEffect(seaPainted1SoundUrl),
  defineSoundEffect(seaPainted2SoundUrl),
] as const;
const islandMarkedSound = defineSoundEffect(islandMarkedSoundUrl);
const emptiedSound = defineSoundEffect(emptiedSoundUrl);
const clueRejectedSound = defineSoundEffect(clueRejectedSoundUrl);
const clearedStepSound = defineSoundEffect(clearedStepSoundUrl);
const clearedFinishSound = defineSoundEffect(clearedFinishSoundUrl);

const nurikabeSounds: readonly SoundEffect[] = [
  ...seaPaintedSounds,
  islandMarkedSound,
  emptiedSound,
  clueRejectedSound,
  clearedStepSound,
  clearedFinishSound,
];

/** 指の1回の動きで数マスが変わったとき、マスごとの音を並べる間合い。 */
const PAINTED_SOUND_SPACING_MS = 28;
/** 指の1回の動きで鳴らす音の上限。それより多くのマスが変わっても、この数だけ鳴らす。 */
const PAINTED_SOUND_MAX_COUNT = 4;
/** クリアの波で鳴らす段の音の上限。 */
const CLEAR_STEP_SOUND_MAX_COUNT = 5;

/** 波が深い段へ進むたびに上げる音の高さ（全音ずつ）。 */
function getClearStepPlaybackRate(index: number): number {
  return 2 ** ((index * 2) / 12);
}

/**
 * 段の音を鳴らす深さ。起点から最も遠い段の手前までを等しい間隔で分け、最も遠い段は仕上げの音に任せる。
 */
function listClearStepSoundSteps(lastStep: number): number[] {
  const count = Math.min(CLEAR_STEP_SOUND_MAX_COUNT, lastStep);
  return Array.from({ length: count }, (_, index) =>
    Math.round((index * lastStep) / count),
  );
}

/**
 * 盤面操作の音とクリアの音を鳴らす。戻す・やり直す・違反の赤・数字が落ち着く変化には鳴らさない。
 * - 塗る音は変わった後の状態で選ぶ（海・島の印・空白）。なぞって数マスが変わったときは、マスごとに揺らぎを付けて並べて鳴らす。
 * - 数字を押した音は、数字が揺れ始めた時に鳴らす。動きを減らす設定では揺れないので鳴らさない。
 * - クリアは、最後に塗ったマスから水が広がる段に合わせて、段の音を高さを上げながら最大5回鳴らし、最も遠い海が光った所で
 *   仕上げの音を鳴らす。動きを減らす設定では波が広がらないので、仕上げの音だけを鳴らす。
 * `cells` はクリアの波の段を、盤面の描く波と同じ起点から数えるのに使う。
 */
export function useNurikabeSoundEffects(
  operation: NurikabeOperation | null,
  progress: GameProgress,
  width: number,
  height: number,
  cells: readonly NurikabeCell[],
) {
  const seaTakeRef = useRef(0);

  function playPaintedSound(cell: NurikabeCell, delayMs: number) {
    if (cell === "sea") {
      const take = seaTakeRef.current;
      seaTakeRef.current = (take + 1) % seaPaintedSounds.length;
      playSound(seaPaintedSounds[take]!, {
        delayMs,
        variation: REPEATED_SOUND_VARIATION,
      });
      return;
    }
    playSound(cell === "island" ? islandMarkedSound : emptiedSound, {
      delayMs,
      variation: REPEATED_SOUND_VARIATION,
    });
  }

  function playOperationSound(current: NurikabeOperation) {
    switch (current.type) {
      case "rejected":
        if (!prefersReducedMotion()) {
          playSound(clueRejectedSound);
        }
        return;
      case "painted": {
        const count = Math.min(
          PAINTED_SOUND_MAX_COUNT,
          current.paintedCellCount,
        );
        for (let index = 0; index < count; index += 1) {
          playPaintedSound(current.cell, index * PAINTED_SOUND_SPACING_MS);
        }
        return;
      }
    }
  }

  function playClearSound() {
    const waveSteps = listSeaWaveSteps(
      width,
      height,
      cells,
      operation?.type === "painted" ? operation.cellIndex : null,
    );
    const lastStep = Math.max(
      0,
      ...waveSteps.filter((step): step is number => step !== null),
    );
    listClearStepSoundSteps(lastStep).forEach((step, index) => {
      playSound(clearedStepSound, {
        delayMs: getNurikabeClearWavePeakDelayMs(step, lastStep),
        playbackRate: getClearStepPlaybackRate(index),
      });
    });
    playSound(clearedFinishSound, {
      delayMs: getNurikabeClearWavePeakDelayMs(lastStep, lastStep),
    });
  }

  usePrepareSoundEffects(nurikabeSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound() {
      playSound(clearedFinishSound);
    },
  });
}
