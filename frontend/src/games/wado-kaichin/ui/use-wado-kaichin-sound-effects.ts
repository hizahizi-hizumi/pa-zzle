import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearedSoundUrl from "@/games/wado-kaichin/assets/sounds/cleared.flac";
import kanjiSettledSoundUrl from "@/games/wado-kaichin/assets/sounds/kanji-settled.flac";
import wordMadeSoundUrl from "@/games/wado-kaichin/assets/sounds/word-made.flac";
import type { WadoKaichinOperation } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import { BANDS_START_MS } from "@/games/wado-kaichin/ui/board/coin-motion";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
} from "@/lib/audio/sound-effects";

const kanjiSettledSound = defineSoundEffect(kanjiSettledSoundUrl);
const wordMadeSound = defineSoundEffect(wordMadeSoundUrl);
const clearedSound = defineSoundEffect(clearedSoundUrl);

const wadoKaichinSounds = [kanjiSettledSound, wordMadeSound, clearedSound];

/** できた熟語の数だけ、ド・ミ・ソの順に重ねる。4つできたときは、クリアの和音に任せる。 */
const wordMadeSemitones = [0, 4, 7] as const;
/** 同時に鳴らすより小さく収まり、いくつ鳴ったかも聞き分けられる間隔。 */
const WORD_MADE_INTERVAL_MS = 45;

function playOperationSound({ madeWordCount }: WadoKaichinOperation): void {
  playSound(kanjiSettledSound, { variation: REPEATED_SOUND_VARIATION });
  if (madeWordCount > wordMadeSemitones.length) {
    return;
  }
  for (const [index, semitones] of wordMadeSemitones
    .slice(0, madeWordCount)
    .entries()) {
    playSound(wordMadeSound, {
      delayMs: index * WORD_MADE_INTERVAL_MS,
      playbackRate: 2 ** (semitones / 12),
    });
  }
}

export function useWadoKaichinSoundEffects(
  operation: WadoKaichinOperation | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(wadoKaichinSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedSound, { delayMs: BANDS_START_MS });
    },
    {
      // 動きを減らす設定では、帯でつないだ硬貨をそのまま見せるので、その姿に和音を添える。
      playReducedMotionClearSound() {
        playSound(clearedSound);
      },
    },
  );
}
