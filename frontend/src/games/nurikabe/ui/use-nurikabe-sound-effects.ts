import { useRef } from "react";

import clearSoundUrl from "@/games/nurikabe/assets/sounds/cleared-finish.flac";
import clueRejectedSoundUrl from "@/games/nurikabe/assets/sounds/clue-rejected.flac";
import emptiedSoundUrl from "@/games/nurikabe/assets/sounds/emptied.flac";
import islandMarkedSoundUrl from "@/games/nurikabe/assets/sounds/island-marked.flac";
import seaPainted1SoundUrl from "@/games/nurikabe/assets/sounds/sea-painted-1.flac";
import seaPainted2SoundUrl from "@/games/nurikabe/assets/sounds/sea-painted-2.flac";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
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

/** 壁を塗る音は1局で何十回も続けて鳴るので、2つのテイクを交互に鳴らす。 */
const seaPaintedSounds = [
  defineSoundEffect(seaPainted1SoundUrl),
  defineSoundEffect(seaPainted2SoundUrl),
] as const;
const islandMarkedSound = defineSoundEffect(islandMarkedSoundUrl);
const emptiedSound = defineSoundEffect(emptiedSoundUrl);
const clueRejectedSound = defineSoundEffect(clueRejectedSoundUrl);
const clearSound = defineSoundEffect(clearSoundUrl);

const nurikabeSounds: readonly SoundEffect[] = [
  ...seaPaintedSounds,
  islandMarkedSound,
  emptiedSound,
  clueRejectedSound,
  clearSound,
];

const PAINTED_SOUND_SPACING_MS = 28;
const PAINTED_SOUND_MAX_COUNT = 4;

export function useNurikabeSoundEffects(
  operation: NurikabeOperation | null,
  progress: GameProgress,
) {
  const seaTakeRef = useRef(0);

  function playPaintedSound(cell: NurikabeCell, delayMs: number) {
    if (cell === "sea") {
      const take = seaTakeRef.current;
      seaTakeRef.current = (take + 1) % seaPaintedSounds.length;
      playSound(seaPaintedSounds[take]!, {
        delayMs,
        variation: REPEATED_SOUND_VARIATION,
      });
      return;
    }
    playSound(cell === "island" ? islandMarkedSound : emptiedSound, {
      delayMs,
      variation: REPEATED_SOUND_VARIATION,
    });
  }

  function playOperationSound(current: NurikabeOperation) {
    switch (current.type) {
      case "rejected":
        if (!prefersReducedMotion()) {
          playSound(clueRejectedSound);
        }
        return;
      case "painted": {
        const count = Math.min(PAINTED_SOUND_MAX_COUNT, current.cellCount);
        for (let index = 0; index < count; index += 1) {
          playPaintedSound(current.cell, index * PAINTED_SOUND_SPACING_MS);
        }
        return;
      }
    }
  }

  usePrepareSoundEffects(nurikabeSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearSound);
      },
    },
  );
}
