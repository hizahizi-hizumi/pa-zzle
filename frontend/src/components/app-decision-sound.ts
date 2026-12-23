import carouselMoveSoundUrl from "@/assets/sounds/carousel-move.flac";
import gameSelectSoundUrl from "@/assets/sounds/game-select.flac";
import playStartSoundUrl from "@/assets/sounds/play-start.flac";
import { usePrepareSoundEffects } from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
} from "@/lib/audio/sound-effects";

const gameSelectSound = defineSoundEffect(gameSelectSoundUrl);

const playStartSound = defineSoundEffect(playStartSoundUrl);
const carouselMoveSound = defineSoundEffect(carouselMoveSoundUrl);

/** 同じ音で鳴らすプレイの始まりと聞き分けられるよう、全音上げる。 */
const PIECE_FRAMED_RATE = 2 ** (2 / 12);

const appDecisionSounds = [gameSelectSound, playStartSound, carouselMoveSound];

export function usePrepareAppDecisionSounds(): void {
  usePrepareSoundEffects(appDecisionSounds);
}

export function playGameSelectSound(): void {
  playSound(gameSelectSound);
}

export function playCarouselMoveSound(): void {
  playSound(carouselMoveSound, {
    variation: REPEATED_SOUND_VARIATION,
    volume: 0.48,
  });
}

export function playPlayStartSound(): void {
  playSound(playStartSound);
}

export function playPieceFramedSound(): void {
  playSound(playStartSound, {
    variation: REPEATED_SOUND_VARIATION,
    playbackRate: PIECE_FRAMED_RATE,
    volume: 0.7,
  });
}

export function playSoundEffectsVolumePreview(): void {
  playSound(playStartSound);
}

export function withPlayStartSound(startPlay: () => void): () => void {
  return function startPlayWithSound() {
    playPlayStartSound();
    startPlay();
  };
}

export const _private = { gameSelectSound, playStartSound, carouselMoveSound };
