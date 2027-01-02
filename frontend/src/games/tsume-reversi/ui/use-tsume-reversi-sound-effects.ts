import { useEffect, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import allBlackSoundUrl from "@/games/tsume-reversi/assets/sounds/all-black.flac";
import flipped1SoundUrl from "@/games/tsume-reversi/assets/sounds/flipped-1.flac";
import flipped2SoundUrl from "@/games/tsume-reversi/assets/sounds/flipped-2.flac";
import flipped3SoundUrl from "@/games/tsume-reversi/assets/sounds/flipped-3.flac";
import placed1SoundUrl from "@/games/tsume-reversi/assets/sounds/placed-1.flac";
import placed2SoundUrl from "@/games/tsume-reversi/assets/sounds/placed-2.flac";
import rejectedSoundUrl from "@/games/tsume-reversi/assets/sounds/rejected.flac";
import whitesRemainedSoundUrl from "@/games/tsume-reversi/assets/sounds/whites-remained.flac";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import type { TsumeReversiPlacement } from "@/games/tsume-reversi/session/session";
import {
  CLEAR_TURN_MS,
  CLEAR_WAVE_STEP_MS,
  getTsumeReversiClearStartMs,
  getTsumeReversiFarthestStepCount,
} from "@/games/tsume-reversi/ui/board/clear/clear-timing";
import {
  getTsumeReversiFlipsDurationMs,
  listTsumeReversiStoneFlips,
} from "@/games/tsume-reversi/ui/board/stone-flip";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

// 続けて何度も鳴る音を機械的にしないため、同じ石の別のテイクを順に使う。
const placedSounds = [
  defineSoundEffect(placed1SoundUrl),
  defineSoundEffect(placed2SoundUrl),
] as const;
const flippedSounds = [
  defineSoundEffect(flipped1SoundUrl),
  defineSoundEffect(flipped2SoundUrl),
  defineSoundEffect(flipped3SoundUrl),
] as const;
const rejectedSound = defineSoundEffect(rejectedSoundUrl);
const whitesRemainedSound = defineSoundEffect(whitesRemainedSoundUrl);
const allBlackSound = defineSoundEffect(allBlackSoundUrl);

const tsumeReversiSounds: readonly SoundEffect[] = [
  ...placedSounds,
  ...flippedSounds,
  rejectedSound,
  whitesRemainedSound,
  allBlackSound,
];

/** 白の石は、黒と同じ音を低く小さくして鳴らし、どちらの手かを聞き分けられるようにする。 */
const sideTones = {
  black: { playbackRate: 1, volume: 1 },
  white: { playbackRate: 0.92, volume: 0.7 },
} as const satisfies Record<
  TsumeReversiSide,
  { playbackRate: number; volume: number }
>;

/** 裏返る石が置いた石から1マス遠くなるごとに、音量に掛ける比。 */
const FLIP_VOLUME_RATIO_PER_STEP = 0.88;

const CLEAR_WAVE_VOLUME = 0.9;
/** 石が回る波が1マス進むごとに上げる高さ。 */
const CLEAR_WAVE_CENTS_PER_STEP = 120;

function pickTake<Sound>(takes: readonly Sound[], order: number): Sound {
  return takes[order % takes.length]!;
}

function playPlacedSound({ side }: TsumeReversiPlacement, id: number): void {
  playSound(pickTake(placedSounds, id), {
    variation: REPEATED_SOUND_VARIATION,
    ...sideTones[side],
  });
}

// 裏返る石の数で音を変えると、多く返す手を褒めて、当てにならない正解の合図になる。
function playFlippedSound(side: TsumeReversiSide, order: number): void {
  const { playbackRate, volume } = sideTones[side];
  playSound(pickTake(flippedSounds, order), {
    variation: REPEATED_SOUND_VARIATION,
    playbackRate,
    volume: volume * FLIP_VOLUME_RATIO_PER_STEP ** order,
  });
}

/** 白が残ってどちらも打てなくなったことを、盤が知らせる時の音。 */
export function playWhitesRemainedSound(): void {
  playSound(whitesRemainedSound);
}

function playClearSounds(placement: TsumeReversiPlacement): void {
  const startMs = getTsumeReversiClearStartMs(placement);
  const farthestStep = getTsumeReversiFarthestStepCount(placement.cellIndex);
  for (let step = 0; step <= farthestStep; step += 1) {
    playSound(pickTake(flippedSounds, step), {
      delayMs: startMs + step * CLEAR_WAVE_STEP_MS,
      playbackRate: 2 ** ((step * CLEAR_WAVE_CENTS_PER_STEP) / 1200),
      volume: CLEAR_WAVE_VOLUME,
    });
  }
  playSound(allBlackSound, {
    delayMs: startMs + farthestStep * CLEAR_WAVE_STEP_MS + CLEAR_TURN_MS,
  });
}

export function useTsumeReversiSoundEffects(
  operation: TsumeReversiOperation | null,
  progress: GameProgress,
): void {
  const flipTimersRef = useRef<number[]>([]);

  function playOperationSound(current: TsumeReversiOperation): void {
    if (current.type === "rejected") {
      playSound(rejectedSound);
      return;
    }
    const { placement } = current;
    playPlacedSound(placement, current.id);
    const flipTimes = new Set(
      listTsumeReversiStoneFlips(placement).map(({ delayMs }) => delayMs),
    );
    // 予約した音は止められず、待ったで戻した盤の上で鳴り続けるので、石が裏返り始める時に1つずつ鳴らす。
    for (const [order, delayMs] of [...flipTimes]
      .toSorted((left, right) => left - right)
      .entries()) {
      flipTimersRef.current.push(
        window.setTimeout(
          () => playFlippedSound(placement.side, order),
          delayMs,
        ),
      );
    }
  }

  function playClearSound(playSounds: (move: TsumeReversiPlacement) => void) {
    if (operation?.type === "placed") playSounds(operation.placement);
  }

  const undone = operation === null;
  useEffect(() => {
    if (undone) return;
    return () => {
      for (const timer of flipTimersRef.current) window.clearTimeout(timer);
      flipTimersRef.current = [];
    };
  }, [undone]);

  usePrepareSoundEffects(tsumeReversiSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, () => playClearSound(playClearSounds), {
    playReducedMotionClearSound() {
      playClearSound((placement) =>
        playSound(allBlackSound, {
          delayMs: getTsumeReversiFlipsDurationMs(placement),
        }),
      );
    },
  });
}
