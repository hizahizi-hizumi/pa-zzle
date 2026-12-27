import blockedSoundUrl from "@/games/hitofude-puzzle/assets/sounds/blocked.flac";
import clearedEndSoundUrl from "@/games/hitofude-puzzle/assets/sounds/cleared-end.flac";
import clearedTrace1SoundUrl from "@/games/hitofude-puzzle/assets/sounds/cleared-trace-1.flac";
import clearedTrace2SoundUrl from "@/games/hitofude-puzzle/assets/sounds/cleared-trace-2.flac";
import clearedTrace3SoundUrl from "@/games/hitofude-puzzle/assets/sounds/cleared-trace-3.flac";
import clearedTrace4SoundUrl from "@/games/hitofude-puzzle/assets/sounds/cleared-trace-4.flac";
import clearedTrace5SoundUrl from "@/games/hitofude-puzzle/assets/sounds/cleared-trace-5.flac";
import pathExtendedSoundUrl from "@/games/hitofude-puzzle/assets/sounds/path-extended.flac";
import pathShortenedSoundUrl from "@/games/hitofude-puzzle/assets/sounds/path-shortened.flac";
import type { HitofudePuzzlePathNotice } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import { getClearTraceDurationMs } from "@/games/hitofude-puzzle/ui/board/play-clear-trace";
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
  type SoundLayer,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const pathExtendedSound = defineSoundEffect(pathExtendedSoundUrl);
const pathShortenedSound = defineSoundEffect(pathShortenedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);

const clearedTraceSounds = [
  clearedTrace1SoundUrl,
  clearedTrace2SoundUrl,
  clearedTrace3SoundUrl,
  clearedTrace4SoundUrl,
  clearedTrace5SoundUrl,
].map(defineSoundEffect);

const clearedEndSound = defineSoundEffect(clearedEndSoundUrl);

const hitofudePuzzleSounds: readonly SoundEffect[] = [
  pathExtendedSound,
  pathShortenedSound,
  blockedSound,
  ...clearedTraceSounds,
  clearedEndSound,
];

function createClearedSoundLayers(cellCount: number): SoundLayer[] {
  const traceDurationMs = getClearTraceDurationMs(cellCount);
  const stepMs = traceDurationMs / clearedTraceSounds.length;
  return [
    ...clearedTraceSounds.map(
      function createTraceLayer(sound, index): SoundLayer {
        return { sound, offsetMs: index * stepMs };
      },
    ),
    { sound: clearedEndSound, offsetMs: traceDurationMs },
  ];
}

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

function playReducedMotionClearSound() {
  playSound(clearedEndSound);
}

export function useHitofudePuzzleSoundEffects(
  pathNotice: HitofudePuzzlePathNotice | null,
  progress: GameProgress,
  pathLength: number,
) {
  usePrepareSoundEffects(hitofudePuzzleSounds);
  useOperationSound(pathNotice, playPathNoticeSound);
  useClearSound(
    progress,
    function playClearSound() {
      playLayeredSound(createClearedSoundLayers(pathLength));
    },
    { playReducedMotionClearSound },
  );
}
