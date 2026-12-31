import { useRef } from "react";

import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import cardDrawnSoundUrl from "@/games/solitaire/assets/sounds/card-drawn.flac";
import cardFounded1SoundUrl from "@/games/solitaire/assets/sounds/card-founded-1.flac";
import cardFounded2SoundUrl from "@/games/solitaire/assets/sounds/card-founded-2.flac";
import cardPlacedSoundUrl from "@/games/solitaire/assets/sounds/card-placed.flac";
import clearFinishSoundUrl from "@/games/solitaire/assets/sounds/clear-finish.flac";
import placementRejectedSoundUrl from "@/games/solitaire/assets/sounds/placement-rejected.flac";
import stockRecycledSoundUrl from "@/games/solitaire/assets/sounds/stock-recycled.flac";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion, REFUSAL_NUDGE_PEAK_MS } from "@/lib/motion";

const cardPlacedSound = defineSoundEffect(cardPlacedSoundUrl);
// 終盤に続けて鳴る組札の音を単調にしないため、異なるテイクを使う。
const cardFoundedSounds = [
  defineSoundEffect(cardFounded1SoundUrl),
  defineSoundEffect(cardFounded2SoundUrl),
] as const;
const cardDrawnSound = defineSoundEffect(cardDrawnSoundUrl);
const stockRecycledSound = defineSoundEffect(stockRecycledSoundUrl);
const placementRejectedSound = defineSoundEffect(placementRejectedSoundUrl);
const clearFinishSound = defineSoundEffect(clearFinishSoundUrl);

const solitaireSounds: readonly SoundEffect[] = [
  cardPlacedSound,
  ...cardFoundedSounds,
  cardDrawnSound,
  stockRecycledSound,
  placementRejectedSound,
  clearFinishSound,
];

export function useSolitaireSoundEffects(
  operation: SolitaireOperation | null,
  progress: GameProgress,
  selectedSource: SolitaireSource | null,
) {
  const foundedTakeRef = useRef(0);

  function playOperationSound(current: SolitaireOperation) {
    switch (current.type) {
      case "source-selected":
      case "source-deselected":
        return;
      case "invalid":
        playSound(placementRejectedSound, {
          delayMs:
            selectedSource === null || prefersReducedMotion()
              ? 0
              : REFUSAL_NUDGE_PEAK_MS,
        });
        return;
      case "moved": {
        const { move } = current;
        if (move.kind === "draw") {
          playSound(cardDrawnSound, { variation: REPEATED_SOUND_VARIATION });
          return;
        }
        if (move.kind === "recycle") {
          playSound(stockRecycledSound);
          return;
        }
        if (move.destination.pile === "foundation") {
          const take = foundedTakeRef.current;
          foundedTakeRef.current = (take + 1) % cardFoundedSounds.length;
          playSound(cardFoundedSounds[take]!, {
            variation: REPEATED_SOUND_VARIATION,
          });
          return;
        }
        playSound(cardPlacedSound, {
          variation: REPEATED_SOUND_VARIATION,
        });
        return;
      }
    }
  }

  function playClearSound() {
    playSound(clearFinishSound, { delayMs: CLEAR_LEAD_MS });
  }

  usePrepareSoundEffects(solitaireSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound() {
      playSound(clearFinishSound);
    },
  });
}
