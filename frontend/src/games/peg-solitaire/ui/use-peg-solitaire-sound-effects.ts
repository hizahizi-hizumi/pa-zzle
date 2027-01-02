import clearChordSoundUrl from "@/games/peg-solitaire/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/peg-solitaire/assets/sounds/clear-step.flac";
import landedSoundUrl from "@/games/peg-solitaire/assets/sounds/landed.flac";
import refusedSoundUrl from "@/games/peg-solitaire/assets/sounds/refused.flac";
import removedSoundUrl from "@/games/peg-solitaire/assets/sounds/removed.flac";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import {
  GATHER_SPREAD_MS,
  GATHER_START_MS,
  HOP_LANDING_MS,
  HOP_START_MS,
} from "@/games/peg-solitaire/ui/board/clear/clear-timing";
import { getJumpTiming } from "@/games/peg-solitaire/ui/board/jump-timing";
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

const landedSound = defineSoundEffect(landedSoundUrl);
const removedSound = defineSoundEffect(removedSoundUrl);
const refusedSound = defineSoundEffect(refusedSoundUrl);
const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const pegSolitaireSounds: readonly SoundEffect[] = [
  landedSound,
  removedSound,
  refusedSound,
  clearStepSound,
  clearChordSound,
];

/** 集まるペグに付ける音の高さ。仕上げの和音と同じト長調の五音音階で上がる。 */
const CLEAR_STEP_SEMITONES = [0, 2, 4, 7, 9];

/** 動きを減らす設定で、最後の1手の音の後に仕上げの和音を鳴らすまで。 */
const REDUCED_MOTION_CHORD_DELAY_MS = 240;

// 続けて跳べる数や残りのペグの数で音を変えると、正しい手かどうかの手がかりになる。
function playJumpSounds(dragged: boolean) {
  const { landingMs, removalStartMs } = getJumpTiming(dragged);
  const landingDelayMs = prefersReducedMotion() ? 0 : landingMs;
  playSound(landedSound, {
    delayMs: landingDelayMs,
    variation: REPEATED_SOUND_VARIATION,
  });
  playSound(removedSound, {
    delayMs: landingDelayMs + removalStartMs - landingMs,
    variation: REPEATED_SOUND_VARIATION,
  });
}

function playOperationSound(operation: PegSolitaireOperation) {
  switch (operation.type) {
    case "jumped":
      playJumpSounds(operation.dragged);
      return;
    case "rejected":
      // 動きを減らす設定では、選んだペグが揺れず、画面が何も変わらない。
      if (!prefersReducedMotion()) {
        playSound(refusedSound, { variation: REPEATED_SOUND_VARIATION });
      }
      return;
    case "returned":
      if (operation.refused) {
        playSound(refusedSound, { variation: REPEATED_SOUND_VARIATION });
      }
      return;
  }
}

function playClearSound() {
  for (const [index, semitones] of CLEAR_STEP_SEMITONES.entries()) {
    playSound(clearStepSound, {
      delayMs:
        GATHER_START_MS +
        (GATHER_SPREAD_MS * index) / (CLEAR_STEP_SEMITONES.length - 1),
      playbackRate: 2 ** (semitones / 12),
    });
  }
  playSound(clearChordSound, { delayMs: HOP_START_MS });
  playSound(landedSound, { delayMs: HOP_LANDING_MS });
}

function playReducedMotionClearSound() {
  playSound(clearChordSound, { delayMs: REDUCED_MOTION_CHORD_DELAY_MS });
}

export function usePegSolitaireSoundEffects(
  operation: PegSolitaireOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(pegSolitaireSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, { playReducedMotionClearSound });
}
