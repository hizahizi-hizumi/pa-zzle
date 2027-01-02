import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import { RULE_CLEAR_END_MS, RULE_CLEAR_LEAD_MS } from "@/games/rule-motion";
import invalidSoundUrl from "@/games/slide-puzzle/assets/sounds/invalid.flac";
import ringClosedSoundUrl from "@/games/slide-puzzle/assets/sounds/ring-closed.flac";
import ringTracedSoundUrl from "@/games/slide-puzzle/assets/sounds/ring-traced.flac";
import slidSoundUrl from "@/games/slide-puzzle/assets/sounds/slid.flac";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const slidSound = defineSoundEffect(slidSoundUrl);

const invalidSound = defineSoundEffect(invalidSoundUrl);

const ringTracedSound = defineSoundEffect(ringTracedSoundUrl);

const ringClosedSound = defineSoundEffect(ringClosedSoundUrl);

const slidePuzzleSounds: readonly SoundEffect[] = [
  slidSound,
  invalidSound,
  ringTracedSound,
  ringClosedSound,
];

function playOperationSound(operation: SlidePuzzleOperation) {
  switch (operation.type) {
    case "slid":
      playSound(slidSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "invalid":
      if (!prefersReducedMotion()) {
        playSound(invalidSound);
      }
      return;
  }
}

export function useSlidePuzzleSoundEffects(
  operation: SlidePuzzleOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(slidePuzzleSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(ringTracedSound, { delayMs: RULE_CLEAR_LEAD_MS });
      playSound(ringClosedSound, { delayMs: RULE_CLEAR_END_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(ringClosedSound);
      },
    },
  );
}
