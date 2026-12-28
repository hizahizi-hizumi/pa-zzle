import clearChordSoundUrl from "@/games/lights-off/assets/sounds/clear-chord.flac";
import markPlacedSoundUrl from "@/games/lights-off/assets/sounds/mark-placed.flac";
import markRemovedSoundUrl from "@/games/lights-off/assets/sounds/mark-removed.flac";
import moonlightRisingSoundUrl from "@/games/lights-off/assets/sounds/moonlight-rising.flac";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { MOONLIGHT_START_MS } from "@/games/lights-off/ui/board/clear/LightsOffClearAnimation";
import { MOONLIGHT_SWEEP_MS } from "@/games/lights-off/ui/board/clear/moonlight";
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

const markPlacedSound = defineSoundEffect(markPlacedSoundUrl);
const markRemovedSound = defineSoundEffect(markRemovedSoundUrl);
const moonlightRisingSound = defineSoundEffect(moonlightRisingSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const lightsOffSounds: readonly SoundEffect[] = [
  markPlacedSound,
  markRemovedSound,
  moonlightRisingSound,
  clearChordSound,
];

/** 月明かりの帯が、盤の真ん中を通る時。 */
const CLEAR_CHORD_DELAY_MS = MOONLIGHT_START_MS + MOONLIGHT_SWEEP_MS / 2;

// 消えた数や点いた数で音を変えると、押すべきマスかどうかの当てにならない手がかりになるので、印が付いたか消えたかだけで分ける。
function playOperationSound({ marked }: LightsOffOperation) {
  playSound(marked ? markPlacedSound : markRemovedSound, {
    variation: REPEATED_SOUND_VARIATION,
  });
}

export function useLightsOffSoundEffects(
  operation: LightsOffOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(lightsOffSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(moonlightRisingSound, { delayMs: MOONLIGHT_START_MS });
      playSound(clearChordSound, { delayMs: CLEAR_CHORD_DELAY_MS });
    },
    {
      // 動きを減らす設定では、全部消えた盤面をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playSound(clearChordSound);
      },
    },
  );
}
