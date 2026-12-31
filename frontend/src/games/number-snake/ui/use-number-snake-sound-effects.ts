import clearedChordSoundUrl from "@/games/number-snake/assets/sounds/cleared-chord.flac";
import linkedSoundUrl from "@/games/number-snake/assets/sounds/linked.flac";
import placedSoundUrl from "@/games/number-snake/assets/sounds/placed.flac";
import removedSoundUrl from "@/games/number-snake/assets/sounds/removed.flac";
import type { NumberSnakeOperation } from "@/games/number-snake/play/use-number-snake-play";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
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

/** 置いた音と、つながった音を聞き分けられる間隔。 */
const LINKED_SOUND_DELAY_MS = 80;
/** 前後の両方とつながったとき、2つのつながる音を聞き分けられる間隔。 */
const LINK_INTERVAL_MS = 45;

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
        offsetMs: LINKED_SOUND_DELAY_MS + index * LINK_INTERVAL_MS,
      })),
    ],
    { variation: REPEATED_SOUND_VARIATION },
  );
}

export function useNumberSnakeSoundEffects(
  operation: NumberSnakeOperation | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(numberSnakeSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    () => {
      playSound(clearedChordSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearedChordSound);
      },
    },
  );
}
