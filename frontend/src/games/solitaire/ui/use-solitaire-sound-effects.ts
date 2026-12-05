import { useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import cardDrawnSoundUrl from "@/games/solitaire/assets/sounds/card-drawn.flac";
import cardFounded1SoundUrl from "@/games/solitaire/assets/sounds/card-founded-1.flac";
import cardFounded2SoundUrl from "@/games/solitaire/assets/sounds/card-founded-2.flac";
import cardPlacedSoundUrl from "@/games/solitaire/assets/sounds/card-placed.flac";
import cardsSlidSoundUrl from "@/games/solitaire/assets/sounds/cards-slid.flac";
import clearChimeSoundUrl from "@/games/solitaire/assets/sounds/clear-chime.flac";
import clearFinishSoundUrl from "@/games/solitaire/assets/sounds/clear-finish.flac";
import placementRejectedSoundUrl from "@/games/solitaire/assets/sounds/placement-rejected.flac";
import stockRecycledSoundUrl from "@/games/solitaire/assets/sounds/stock-recycled.flac";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import { solitaireSuits } from "@/games/solitaire/puzzle/card";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import {
  SOLITAIRE_BUMP_CONTACT_OFFSET,
  SOLITAIRE_BUMP_DURATION_MS,
  SOLITAIRE_CARD_MOVE_DURATION_MS,
  SOLITAIRE_CLEAR_GLOW_DURATION_MS,
  SOLITAIRE_CLEAR_GLOW_STAGGER_MS,
} from "@/games/solitaire/ui/board/board-motion-timing";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const cardPlacedSound = defineSoundEffect(cardPlacedSoundUrl);
/** 組札へ運ぶ音は1局で52回、終盤には続けて鳴るので、2つのテイクを交互に鳴らす。 */
const cardFoundedSounds = [
  defineSoundEffect(cardFounded1SoundUrl),
  defineSoundEffect(cardFounded2SoundUrl),
] as const;
const cardDrawnSound = defineSoundEffect(cardDrawnSoundUrl);
const stockRecycledSound = defineSoundEffect(stockRecycledSoundUrl);
const cardsSlidSound = defineSoundEffect(cardsSlidSoundUrl);
const placementRejectedSound = defineSoundEffect(placementRejectedSoundUrl);
const clearChimeSound = defineSoundEffect(clearChimeSoundUrl);
const clearFinishSound = defineSoundEffect(clearFinishSoundUrl);

const solitaireSounds: readonly SoundEffect[] = [
  cardPlacedSound,
  ...cardFoundedSounds,
  cardDrawnSound,
  stockRecycledSound,
  cardsSlidSound,
  placementRejectedSound,
  clearChimeSound,
  clearFinishSound,
];

/** 組札が照り始めてから、その組札の音を鳴らすまで。照って大きくなりかけた所に合わせる。 */
const CLEAR_CHIME_LEAD_MS = 60;

/** 組札が順に照るたびに上げる音の高さ（全音ずつ）。 */
function getClearChimePlaybackRate(index: number): number {
  return 2 ** ((index * 2) / 12);
}

/** 動きを減らす設定では札が移らないので、着くのを待たない。 */
function getArrivalDelayMs(): number {
  return prefersReducedMotion() ? 0 : SOLITAIRE_CARD_MOVE_DURATION_MS;
}

/**
 * 盤面操作の音とクリアの音を鳴らす。選ぶ・選ぶのをやめる操作には鳴らさない。
 * - 札を列へ置く・組札へ運ぶ・捨て札を山札へ戻す音は、札が着いた時に鳴らす。2枚以上を動かしたときは、動き始めに束が擦れる層を重ねる。
 * - 山札をめくる音は、めくり始めた時に鳴らす。
 * - 置けない音は、選んだ札が置けない山に当たった時（選んでいなければ山が揺れ始めた時）に鳴らす。動きを減らす設定では動きが無いので鳴らさない。
 * - クリアは、組札が順に照るたびに高さを上げて4回鳴らし、照らし終えた所で仕上げの音を鳴らす。動きを減らす設定では、照らさずに
 *   揃った組札を見せるので、仕上げの音だけを鳴らす。
 * `selectedSource` は今選んでいる置き元で、置けない音を、選んだ札が当たる動きと山が揺れる動きのどちらに合わせるかに使う。
 */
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
        if (!prefersReducedMotion()) {
          playSound(placementRejectedSound, {
            delayMs:
              selectedSource === null
                ? 0
                : SOLITAIRE_BUMP_DURATION_MS * SOLITAIRE_BUMP_CONTACT_OFFSET,
          });
        }
        return;
      case "moved": {
        const { move } = current;
        if (move.kind === "draw") {
          playSound(cardDrawnSound, { variation: REPEATED_SOUND_VARIATION });
          return;
        }
        if (move.kind === "recycle") {
          playSound(stockRecycledSound, { delayMs: getArrivalDelayMs() });
          return;
        }
        if (move.destination.pile === "foundation") {
          const take = foundedTakeRef.current;
          foundedTakeRef.current = (take + 1) % cardFoundedSounds.length;
          playSound(cardFoundedSounds[take]!, {
            delayMs: getArrivalDelayMs(),
            variation: REPEATED_SOUND_VARIATION,
          });
          return;
        }
        if (move.cardCount >= 2) {
          playSound(cardsSlidSound, { variation: REPEATED_SOUND_VARIATION });
        }
        playSound(cardPlacedSound, {
          delayMs: getArrivalDelayMs(),
          variation: REPEATED_SOUND_VARIATION,
        });
        return;
      }
    }
  }

  function playClearSound() {
    solitaireSuits.forEach((_, index) => {
      playSound(clearChimeSound, {
        delayMs:
          SOLITAIRE_CARD_MOVE_DURATION_MS +
          index * SOLITAIRE_CLEAR_GLOW_STAGGER_MS +
          CLEAR_CHIME_LEAD_MS,
        playbackRate: getClearChimePlaybackRate(index),
      });
    });
    playSound(clearFinishSound, {
      delayMs:
        SOLITAIRE_CARD_MOVE_DURATION_MS +
        (solitaireSuits.length - 1) * SOLITAIRE_CLEAR_GLOW_STAGGER_MS +
        SOLITAIRE_CLEAR_GLOW_DURATION_MS,
    });
  }

  usePrepareSoundEffects(solitaireSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound() {
      playSound(clearFinishSound);
    },
  });
}
