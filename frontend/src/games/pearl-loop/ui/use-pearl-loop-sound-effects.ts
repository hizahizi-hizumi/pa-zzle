import { useLayoutEffect, useRef } from "react";

import clearChordSoundUrl from "@/games/pearl-loop/assets/sounds/clear-chord.flac";
import crossMarkedSoundUrl from "@/games/pearl-loop/assets/sounds/cross-marked.flac";
import emptiedSoundUrl from "@/games/pearl-loop/assets/sounds/emptied.flac";
import lineDrawnSoundUrl from "@/games/pearl-loop/assets/sounds/line-drawn.flac";
import pearlPassedSoundUrl from "@/games/pearl-loop/assets/sounds/pearl-passed.flac";
import {
  listPearlLoopEdgeChanges,
  type PearlLoopEdgeChange,
} from "@/games/pearl-loop/play/edge-changes";
import type { PearlLoopBoardOrigin } from "@/games/pearl-loop/play/use-pearl-loop-play";
import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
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

const edgeChangeSounds = {
  "line-drawn": defineSoundEffect(lineDrawnSoundUrl),
  "pearl-passed": defineSoundEffect(pearlPassedSoundUrl),
  "cross-marked": defineSoundEffect(crossMarkedSoundUrl),
  emptied: defineSoundEffect(emptiedSoundUrl),
} as const satisfies Record<PearlLoopEdgeChange, SoundEffect>;

const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const pearlLoopSounds: readonly SoundEffect[] = [
  ...Object.values(edgeChangeSounds),
  clearChordSound,
];

/** 速くなぞって1度に何本も変わったときも、1本ずつの音に聞こえるようにずらす間隔。 */
const EDGE_SOUND_INTERVAL_MS = 40;
/** これより遅れる音は、盤面の変化とずれて聞こえるので鳴らさない。 */
const EDGE_SOUND_DELAY_LIMIT_MS = 120;

function useEdgeChangeSounds(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  boardOrigin: PearlLoopBoardOrigin,
) {
  const shownEdgeStatesRef = useRef(edgeStates);
  const nextSoundAtRef = useRef(0);

  // 続けて届いた操作が画面のどの辺を変えたかは、まとめて描いた盤面で初めて決まるので、イベントハンドラでは鳴らせない。
  useLayoutEffect(() => {
    const shownEdgeStates = shownEdgeStatesRef.current;
    shownEdgeStatesRef.current = edgeStates;
    if (boardOrigin !== "operated" || shownEdgeStates === edgeStates) {
      return;
    }
    const now = performance.now();
    for (const change of listPearlLoopEdgeChanges(
      board,
      shownEdgeStates,
      edgeStates,
    )) {
      const delayMs = Math.max(0, nextSoundAtRef.current - now);
      if (delayMs > EDGE_SOUND_DELAY_LIMIT_MS) {
        return;
      }
      nextSoundAtRef.current = now + delayMs + EDGE_SOUND_INTERVAL_MS;
      playSound(edgeChangeSounds[change], {
        delayMs,
        variation: REPEATED_SOUND_VARIATION,
      });
    }
  }, [board, edgeStates, boardOrigin]);
}

export function usePearlLoopSoundEffects(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  boardOrigin: PearlLoopBoardOrigin,
  progress: GameProgress,
) {
  usePrepareSoundEffects(pearlLoopSounds);
  useEdgeChangeSounds(board, edgeStates, boardOrigin);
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
