import clearedSoundUrl from "@/games/minesweeper/assets/sounds/cleared.flac";
import flagPlacedSoundUrl from "@/games/minesweeper/assets/sounds/flag-placed.flac";
import flagRemovedSoundUrl from "@/games/minesweeper/assets/sounds/flag-removed.flac";
import mineSteppedSoundUrl from "@/games/minesweeper/assets/sounds/mine-stepped.flac";
import openingTickSoundUrl from "@/games/minesweeper/assets/sounds/opening-tick-1.flac";
import type { MinesweeperOperation } from "@/games/minesweeper/play/use-minesweeper-play";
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

const openedSound = defineSoundEffect(openingTickSoundUrl);

const flagPlacedSound = defineSoundEffect(flagPlacedSoundUrl);

const flagRemovedSound = defineSoundEffect(flagRemovedSoundUrl);

const mineSteppedSound = defineSoundEffect(mineSteppedSoundUrl);

const clearedSound = defineSoundEffect(clearedSoundUrl);

const minesweeperSounds: readonly SoundEffect[] = [
  openedSound,
  flagPlacedSound,
  flagRemovedSound,
  mineSteppedSound,
  clearedSound,
];

function playOperationSound(operation: MinesweeperOperation) {
  switch (operation.type) {
    case "cells-opened":
      playSound(openedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "mine-stepped":
      playSound(mineSteppedSound);
      return;
    case "flag-placed":
      playSound(flagPlacedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "flag-removed":
      playSound(flagRemovedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
  }
}

function playClearSound() {
  playSound(clearedSound, { delayMs: CLEAR_LEAD_MS });
}

export function useMinesweeperSoundEffects(
  operation: MinesweeperOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(minesweeperSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound() {
      playSound(clearedSound);
    },
  });
}
