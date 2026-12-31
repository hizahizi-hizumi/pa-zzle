import blockedSoundUrl from "@/games/hitofude-puzzle/assets/sounds/blocked.flac";
import clearedEndSoundUrl from "@/games/hitofude-puzzle/assets/sounds/cleared-end.flac";
import pathExtendedSoundUrl from "@/games/hitofude-puzzle/assets/sounds/path-extended.flac";
import pathShortenedSoundUrl from "@/games/hitofude-puzzle/assets/sounds/path-shortened.flac";
import type { HitofudePuzzlePathNotice } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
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

const pathExtendedSound = defineSoundEffect(pathExtendedSoundUrl);
const pathShortenedSound = defineSoundEffect(pathShortenedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);

const clearedEndSound = defineSoundEffect(clearedEndSoundUrl);

const hitofudePuzzleSounds: readonly SoundEffect[] = [
  pathExtendedSound,
  pathShortenedSound,
  blockedSound,
  clearedEndSound,
];

function isBlockedWithoutVisibleChange(
  notice: Extract<HitofudePuzzlePathNotice, { change: "blocked" }>,
): boolean {
  return notice.cell === null && prefersReducedMotion();
}

function playPathNoticeSound(notice: HitofudePuzzlePathNotice) {
  switch (notice.change) {
    case "extended":
      playSound(pathExtendedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "shortened":
      playSound(pathShortenedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "blocked":
      if (!isBlockedWithoutVisibleChange(notice)) {
        playSound(blockedSound);
      }
      return;
  }
}

export function useHitofudePuzzleSoundEffects(
  pathNotice: HitofudePuzzlePathNotice | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(hitofudePuzzleSounds);
  useOperationSound(pathNotice, playPathNoticeSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedEndSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearedEndSound);
      },
    },
  );
}
