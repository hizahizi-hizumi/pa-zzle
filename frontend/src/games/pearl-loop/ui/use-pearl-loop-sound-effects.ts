import { useEffect, useLayoutEffect, useRef } from "react";

import clearChordSoundUrl from "@/games/pearl-loop/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/pearl-loop/assets/sounds/clear-step.flac";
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
import { getPearlTwinkleStartMs } from "@/games/pearl-loop/ui/board/constellation-clear";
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

const edgeChangeSounds = {
  "line-drawn": defineSoundEffect(lineDrawnSoundUrl),
  "pearl-passed": defineSoundEffect(pearlPassedSoundUrl),
  "cross-marked": defineSoundEffect(crossMarkedSoundUrl),
  emptied: defineSoundEffect(emptiedSoundUrl),
} as const satisfies Record<PearlLoopEdgeChange, SoundEffect>;

const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const pearlLoopSounds: readonly SoundEffect[] = [
  ...Object.values(edgeChangeSounds),
  clearStepSound,
  clearChordSound,
];

/** 速くなぞって1度に何本も変わったときも、1本ずつの音に聞こえるようにずらす間隔。 */
const EDGE_SOUND_INTERVAL_MS = 40;
/** これより遅れる音は、盤面の変化とずれて聞こえるので鳴らさない。 */
const EDGE_SOUND_DELAY_LIMIT_MS = 120;

/** ド・ソ・ミ・ラ・ソと、輪をめぐるように行き来して、仕上げのドの和音へつなぐ。 */
const clearStepSemitones = [0, 7, 4, 9, 7] as const;

type ScheduledSound = { delayMs: number; play: () => void };

/** 真珠の数によらず音の数を抑え、またたく真珠のうち間を均した何個かに旋律の音を、最後の1個に和音を合わせる。 */
function createClearSounds(pearlCount: number): ScheduledSound[] {
  const lastPearl = Math.max(0, pearlCount - 1);
  const stepCount = Math.min(clearStepSemitones.length, lastPearl);
  return [
    ...clearStepSemitones
      .slice(0, stepCount)
      .map(function createStep(semitones, step): ScheduledSound {
        const pearl = Math.round((step * lastPearl) / stepCount);
        return {
          delayMs: getPearlTwinkleStartMs(pearl, pearlCount),
          play: () =>
            playSound(clearStepSound, { playbackRate: 2 ** (semitones / 12) }),
        };
      }),
    {
      delayMs: getPearlTwinkleStartMs(lastPearl, pearlCount),
      play: () => playSound(clearChordSound),
    },
  ];
}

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

function useConstellationClearSounds(
  progress: GameProgress,
  pearlCount: number,
) {
  const timersRef = useRef<number[]>([]);

  useClearSound(
    progress,
    function playClearSounds() {
      timersRef.current = createClearSounds(pearlCount).map(
        ({ delayMs, play }) => window.setTimeout(play, delayMs),
      );
    },
    {
      // 動きを減らす設定では、完成した星座をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playSound(clearChordSound);
      },
    },
  );

  // 演出を飛ばしたり画面を離れたりした後に、残りの音が結果の場面で鳴らないようにする。
  useEffect(() => {
    if (progress !== "clearing") {
      return;
    }
    return function stopRemainingSounds() {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
    };
  }, [progress]);
}

export function usePearlLoopSoundEffects(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  boardOrigin: PearlLoopBoardOrigin,
  progress: GameProgress,
) {
  usePrepareSoundEffects(pearlLoopSounds);
  useEdgeChangeSounds(board, edgeStates, boardOrigin);
  useConstellationClearSounds(
    progress,
    board.pearls.filter((pearl) => pearl !== null).length,
  );
}
