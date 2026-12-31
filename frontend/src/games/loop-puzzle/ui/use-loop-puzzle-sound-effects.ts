import { useLayoutEffect, useRef } from "react";

import clearChordSoundUrl from "@/games/loop-puzzle/assets/sounds/clear-chord.flac";
import crossMarkedSoundUrl from "@/games/loop-puzzle/assets/sounds/cross-marked.flac";
import emptiedSoundUrl from "@/games/loop-puzzle/assets/sounds/emptied.flac";
import lineDrawnSoundUrl from "@/games/loop-puzzle/assets/sounds/line-drawn.flac";
import type { LoopPuzzleOperation } from "@/games/loop-puzzle/session/operation";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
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

const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const loopPuzzleSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearChordSound,
];

/** 速くなぞって1度に何本も引いたときも、1本ずつの音に聞こえるようにずらす間隔。 */
const OPERATION_SOUND_INTERVAL_MS = 40;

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
) {
  usePrepareSoundEffects(loopPuzzleSounds);
  useOperationSounds(operations);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearChordSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearChordSound);
      },
    },
  );
}
