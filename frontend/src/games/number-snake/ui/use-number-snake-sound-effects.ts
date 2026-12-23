import clearedChordSoundUrl from "@/games/number-snake/assets/sounds/cleared-chord.flac";
import linkedSoundUrl from "@/games/number-snake/assets/sounds/linked.flac";
import placedSoundUrl from "@/games/number-snake/assets/sounds/placed.flac";
import removedSoundUrl from "@/games/number-snake/assets/sounds/removed.flac";
import type { NumberSnakeOperation } from "@/games/number-snake/play/use-number-snake-play";
import {
  getNumberSnakeClearArrivalMs,
  NUMBER_SNAKE_CLEAR_BEAD_PEAK_MS,
  NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
  NUMBER_SNAKE_CORD_TUG_PEAK_MS,
} from "@/games/number-snake/ui/board/board-motion-timing";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playLayeredSound,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const placedSound = defineSoundEffect(placedSoundUrl);
const linkedSound = defineSoundEffect(linkedSoundUrl);
const removedSound = defineSoundEffect(removedSoundUrl);
const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const numberSnakeSounds: readonly SoundEffect[] = [
  placedSound,
  linkedSound,
  removedSound,
  clearedChordSound,
];

/** 前後の両方とつながったとき、2つの留める音を聞き分けられる間隔。 */
const LINK_INTERVAL_MS = 45;

/** 広い盤面でも、道をたどる音をこれより細かく刻まない。 */
const CLEAR_LINK_SOUND_LIMIT = 16;
/** 続けて重なる留める音が、仕上げの和音より前へ出ないようにする。 */
const CLEAR_LINK_VOLUME = 0.6;
/** 道の終わりへ向けて、和音の3度上まで高くしていく。 */
const CLEAR_LINK_RISE_SEMITONES = 4;

function playOperationSound(operation: NumberSnakeOperation): void {
  if (operation.type === "removed") {
    playSound(removedSound, { variation: REPEATED_SOUND_VARIATION });
    return;
  }
  playLayeredSound(
    [
      { sound: placedSound, offsetMs: 0 },
      ...Array.from({ length: operation.connectionCount }, (_, index) => ({
        sound: linkedSound,
        offsetMs: NUMBER_SNAKE_CORD_TUG_PEAK_MS + index * LINK_INTERVAL_MS,
      })),
    ],
    { variation: REPEATED_SOUND_VARIATION },
  );
}

/** `cellCount` は道の長さ。 */
export function useNumberSnakeSoundEffects(
  operation: NumberSnakeOperation | null,
  progress: GameProgress,
  cellCount: number,
): void {
  usePrepareSoundEffects(numberSnakeSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    () => {
      const linkCount = Math.min(CLEAR_LINK_SOUND_LIMIT, cellCount);
      for (let index = 0; index < linkCount; index += 1) {
        const ratio = index / (linkCount - 1);
        playSound(linkedSound, {
          delayMs:
            getNumberSnakeClearArrivalMs(ratio) +
            NUMBER_SNAKE_CLEAR_BEAD_PEAK_MS,
          playbackRate: 2 ** ((ratio * CLEAR_LINK_RISE_SEMITONES) / 12),
          volume: CLEAR_LINK_VOLUME,
        });
      }
      playSound(clearedChordSound, {
        delayMs: NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
      });
    },
    {
      // 動きを減らす設定では、つながった盤をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playSound(clearedChordSound);
      },
    },
  );
}

export const _private = { CLEAR_LINK_RISE_SEMITONES, CLEAR_LINK_SOUND_LIMIT };
