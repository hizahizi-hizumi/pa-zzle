import clearedFinishSoundUrl from "@/games/number-pyramid/assets/sounds/cleared-finish.flac";
import clearedRowSoundUrl from "@/games/number-pyramid/assets/sounds/cleared-row.flac";
import memoErasedSoundUrl from "@/games/number-pyramid/assets/sounds/memo-erased.flac";
import memoWrittenSoundUrl from "@/games/number-pyramid/assets/sounds/memo-written.flac";
import placedSoundUrl from "@/games/number-pyramid/assets/sounds/placed.flac";
import type { NumberPyramidOperation } from "@/games/number-pyramid/play/use-number-pyramid-play";
import { getNumberPyramidClearTimeline } from "@/games/number-pyramid/ui/board/clear/clear-timeline";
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

const placedSound = defineSoundEffect(placedSoundUrl);
const memoWrittenSound = defineSoundEffect(memoWrittenSoundUrl);
const memoErasedSound = defineSoundEffect(memoErasedSoundUrl);
const clearedRowSound = defineSoundEffect(clearedRowSoundUrl);
const clearedFinishSound = defineSoundEffect(clearedFinishSoundUrl);

const numberPyramidSounds: readonly SoundEffect[] = [
  placedSound,
  memoWrittenSound,
  memoErasedSound,
  clearedRowSound,
  clearedFinishSound,
];

/** 1マスに数を1つ置いた感じを残すため、続きの桁は小さく鳴らす。 */
const CONTINUED_DIGIT_VOLUME = 0.5;

/** 段が積み上がるのを、最後の数を置いた音の後に1回だけ鳴らす。 */
const SUM_FILL_DELAY_MS = 90;
const SUM_FILL_VOLUME = 0.55;
/** クリアの段の音のどの高さとも違う、低い所で鳴らす。 */
const SUM_FILL_SEMITONES = -12;

/** 仕上げの音へ向けて上がる、段の音の高さ。段が少ない盤では、後ろから使う。 */
const clearedRowSemitones = [-5, -3, 0, 2, 4] as const;

function getSemitonesRate(semitones: number): number {
  return 2 ** (semitones / 12);
}

// 足し算が合うか、答えと合うかで音を変えると、正しい数かどうかの手がかりになる。
function playOperationSound({ type, fillsSums }: NumberPyramidOperation) {
  switch (type) {
    case "entered":
      playSound(placedSound, { variation: REPEATED_SOUND_VARIATION });
      break;
    case "continued":
      playSound(placedSound, {
        variation: REPEATED_SOUND_VARIATION,
        volume: CONTINUED_DIGIT_VOLUME,
      });
      break;
    case "memo-written":
      playSound(memoWrittenSound, { variation: REPEATED_SOUND_VARIATION });
      break;
    case "memo-erased":
      playSound(memoErasedSound, { variation: REPEATED_SOUND_VARIATION });
      break;
    case "erased":
      break;
  }
  if (fillsSums && !prefersReducedMotion()) {
    playSound(clearedRowSound, {
      delayMs: SUM_FILL_DELAY_MS,
      volume: SUM_FILL_VOLUME,
      playbackRate: getSemitonesRate(SUM_FILL_SEMITONES),
    });
  }
}

export function useNumberPyramidSoundEffects(
  operation: NumberPyramidOperation | null,
  progress: GameProgress,
  baseSize: number,
): void {
  usePrepareSoundEffects(numberPyramidSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      const { climbs, gatheredMs } = getNumberPyramidClearTimeline(
        baseSize,
        operation?.fillsSums ?? false,
      );
      const semitones = clearedRowSemitones.slice(-climbs.length);
      for (const [index, { startMs }] of climbs.entries()) {
        playSound(clearedRowSound, {
          delayMs: startMs,
          playbackRate: getSemitonesRate(semitones[index] ?? 0),
        });
      }
      playSound(clearedFinishSound, { delayMs: gatheredMs });
    },
    {
      // 動きを減らす設定でも、完成した盤面をしばらく見せるので、その姿に仕上げの音だけを添える。
      playReducedMotionClearSound() {
        playSound(clearedFinishSound);
      },
    },
  );
}
