import clearChordSoundUrl from "@/games/lights-off/assets/sounds/clear-chord.flac";
import pressSoundUrl from "@/games/lights-off/assets/sounds/press.flac";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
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

const pressSound = defineSoundEffect(pressSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const lightsOffSounds: readonly SoundEffect[] = [pressSound, clearChordSound];

/** 最後の1手の音が鳴り終わり、光が盤の端へ広がっている間。 */
const CLEAR_CHORD_DELAY_MS = 250;

// 点くか消えるかや、変わる数で音を変えると、押すべきマスかどうかの当てにならない手がかりになる。
function playPressSound() {
  playSound(pressSound, { variation: REPEATED_SOUND_VARIATION });
}

function playClearSound() {
  playSound(clearChordSound, { delayMs: CLEAR_CHORD_DELAY_MS });
}

export function useLightsOffSoundEffects(
  operation: LightsOffOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(lightsOffSounds);
  useOperationSound(operation, playPressSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound: playClearSound,
  });
}
