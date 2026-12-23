import { useLayoutEffect, useRef } from "react";

import clearChordSoundUrl from "@/games/loop-puzzle/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/loop-puzzle/assets/sounds/clear-step.flac";
import crossMarkedSoundUrl from "@/games/loop-puzzle/assets/sounds/cross-marked.flac";
import emptiedSoundUrl from "@/games/loop-puzzle/assets/sounds/emptied.flac";
import lineDrawnSoundUrl from "@/games/loop-puzzle/assets/sounds/line-drawn.flac";
import type { LoopPuzzleOperation } from "@/games/loop-puzzle/session/operation";
import { getFenceWaveDurationMs } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const operationSounds = {
  "line-drawn": defineSoundEffect(lineDrawnSoundUrl),
  "cross-marked": defineSoundEffect(crossMarkedSoundUrl),
  emptied: defineSoundEffect(emptiedSoundUrl),
} as const satisfies Record<LoopPuzzleOperation["type"], SoundEffect>;

const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const loopPuzzleSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearStepSound,
  clearChordSound,
];

/** 速くなぞって1度に何本も引いたときも、1本ずつの音に聞こえるようにずらす間隔。 */
const OPERATION_SOUND_INTERVAL_MS = 40;

/** ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playClearChord(delayMs: number) {
  playSound(clearChordSound, { delayMs });
}

function useOperationSounds(operations: readonly LoopPuzzleOperation[]) {
  // 開き直した盤面が持つ知らせは、開く前に鳴らしたもの。
  const playedRef = useRef(new WeakSet<LoopPuzzleOperation>(operations));
  const nextSoundAtRef = useRef(0);

  // 盤面を変えた描画で初めて、続けて届いた操作がどの辺を変えたかが決まるので、イベントハンドラでは鳴らせない。
  useLayoutEffect(() => {
    const now = performance.now();
    for (const operation of operations) {
      if (playedRef.current.has(operation)) {
        continue;
      }
      playedRef.current.add(operation);
      const soundAt = Math.max(now, nextSoundAtRef.current);
      nextSoundAtRef.current = soundAt + OPERATION_SOUND_INTERVAL_MS;
      playSound(operationSounds[operation.type], {
        delayMs: soundAt - now,
        variation: REPEATED_SOUND_VARIATION,
      });
    }
  }, [operations]);
}

export function useLoopPuzzleSoundEffects(
  operations: readonly LoopPuzzleOperation[],
  progress: GameProgress,
  lineCount: number,
) {
  usePrepareSoundEffects(loopPuzzleSounds);
  useOperationSounds(operations);
  useClearSound(
    progress,
    function playClearSound() {
      const waveDurationMs = getFenceWaveDurationMs(lineCount);
      clearStepSemitones.forEach(function playStep(semitones, step) {
        playSound(clearStepSound, {
          delayMs: (waveDurationMs * step) / clearStepSemitones.length,
          playbackRate: 2 ** (semitones / 12),
        });
      });
      playClearChord(waveDurationMs);
    },
    {
      // 動きを減らす設定では、羊の入った盤面をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playClearChord(0);
      },
    },
  );
}
