import { useRef } from "react";

import clearedFinishSoundUrl from "@/games/nurikabe/assets/sounds/cleared-finish.flac";
import clearedStepSoundUrl from "@/games/nurikabe/assets/sounds/cleared-step.flac";
import clueRejectedSoundUrl from "@/games/nurikabe/assets/sounds/clue-rejected.flac";
import emptiedSoundUrl from "@/games/nurikabe/assets/sounds/emptied.flac";
import islandMarkedSoundUrl from "@/games/nurikabe/assets/sounds/island-marked.flac";
import seaPainted1SoundUrl from "@/games/nurikabe/assets/sounds/sea-painted-1.flac";
import seaPainted2SoundUrl from "@/games/nurikabe/assets/sounds/sea-painted-2.flac";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  RULE_CLEAR_END_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
} from "@/games/rule-motion";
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
const clearedStepSound = defineSoundEffect(clearedStepSoundUrl);
const clearedFinishSound = defineSoundEffect(clearedFinishSoundUrl);

const nurikabeSounds: readonly SoundEffect[] = [
  ...seaPaintedSounds,
  islandMarkedSound,
  emptiedSound,
  clueRejectedSound,
  clearedStepSound,
  clearedFinishSound,
];

const PAINTED_SOUND_SPACING_MS = 28;
const PAINTED_SOUND_MAX_COUNT = 4;
/** 完成の境目が盤を通る間に、等しい間隔で鳴らす数。 */
const CLEAR_STEP_SOUND_COUNT = 5;

const SEMITONES_PER_CLEAR_STEP = 2;

function getClearStepPlaybackRate(index: number): number {
  return 2 ** ((index * SEMITONES_PER_CLEAR_STEP) / 12);
}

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

  function playClearSound() {
    for (let index = 0; index < CLEAR_STEP_SOUND_COUNT; index += 1) {
      playSound(clearedStepSound, {
        delayMs:
          RULE_CLEAR_LEAD_MS + (index * RULE_CLEAR_MS) / CLEAR_STEP_SOUND_COUNT,
        playbackRate: getClearStepPlaybackRate(index),
      });
    }
    playSound(clearedFinishSound, { delayMs: RULE_CLEAR_END_MS });
  }

  usePrepareSoundEffects(nurikabeSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound() {
      playSound(clearedFinishSound);
    },
  });
}
