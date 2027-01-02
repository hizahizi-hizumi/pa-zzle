import clearChordSoundUrl from "@/games/matchstick/assets/sounds/clear-chord.flac";
import ignitedSoundUrl from "@/games/matchstick/assets/sounds/ignited.flac";
import placedSoundUrl from "@/games/matchstick/assets/sounds/placed.flac";
import refusedSoundUrl from "@/games/matchstick/assets/sounds/refused.flac";
import type {
  MatchstickOperation,
  MatchstickRefusal,
} from "@/games/matchstick/play/use-matchstick-play";
import {
  FLAME_SPREAD_MS,
  FLAME_START_DELAY_MS,
} from "@/games/matchstick/ui/board/clear/clear-timing";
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

const placedSound = defineSoundEffect(placedSoundUrl);
const refusedSound = defineSoundEffect(refusedSoundUrl);
const ignitedSound = defineSoundEffect(ignitedSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const matchstickSounds: readonly SoundEffect[] = [
  placedSound,
  refusedSound,
  ignitedSound,
  clearChordSound,
];

/** 火がともる音の高さ。棒の数だけ鳴らすと長い式ほどうるさいので、式の長さによらず同じ回数にする。 */
const ignitionSemitones = [0, 2, 4, 5] as const;

/** 右端の火がともる音と和音が重ならないようにする間。 */
const CLEAR_CHORD_GAP_MS = 160;

// 読める形になったか、本数を使い切ったか、どこに置いたかで音を変えると、正しい棒や場所を絞る手がかりになる。
function playPlacedSound() {
  playSound(placedSound, { variation: REPEATED_SOUND_VARIATION });
}

function playRefusedSound() {
  playSound(refusedSound, { variation: REPEATED_SOUND_VARIATION });
}

function playClearSound() {
  ignitionSemitones.forEach(function playIgnition(semitones, step) {
    playSound(ignitedSound, {
      delayMs:
        FLAME_START_DELAY_MS +
        (FLAME_SPREAD_MS * step) / (ignitionSemitones.length - 1),
      playbackRate: 2 ** (semitones / 12),
    });
  });
  playSound(clearChordSound, {
    delayMs: FLAME_START_DELAY_MS + FLAME_SPREAD_MS + CLEAR_CHORD_GAP_MS,
  });
}

// 動きを減らす設定では、直した式をそのまま見せるので、その姿に和音だけを添える。
function playReducedMotionClearSound() {
  playSound(clearChordSound, { delayMs: FLAME_START_DELAY_MS });
}

export function useMatchstickSoundEffects(
  operation: MatchstickOperation | null,
  refusal: MatchstickRefusal | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(matchstickSounds);
  useOperationSound(operation, playPlacedSound);
  useOperationSound(refusal, playRefusedSound);
  useClearSound(progress, playClearSound, { playReducedMotionClearSound });
}
