import { useLayoutEffect } from "react";

import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearedResonanceSoundUrl from "@/games/tsume-shogi/assets/sounds/cleared-resonance.flac";
import pieceMovedSoundUrl from "@/games/tsume-shogi/assets/sounds/piece-moved.flac";
import pieceMoved2SoundUrl from "@/games/tsume-shogi/assets/sounds/piece-moved-2.flac";
import pieceMoved3SoundUrl from "@/games/tsume-shogi/assets/sounds/piece-moved-3.flac";
import pieceRepliedSoundUrl from "@/games/tsume-shogi/assets/sounds/piece-replied.flac";
import pieceReplied2SoundUrl from "@/games/tsume-shogi/assets/sounds/piece-replied-2.flac";
import refutedSoundUrl from "@/games/tsume-shogi/assets/sounds/refuted.flac";
import rejectedSoundUrl from "@/games/tsume-shogi/assets/sounds/rejected.flac";
import type { TsumeShogiOperation } from "@/games/tsume-shogi/play/tsume-shogi-operation";
import type { TsumeShogiMove } from "@/games/tsume-shogi/puzzle/moves";
import { getTsumeShogiLandingMs } from "@/games/tsume-shogi/ui/board/piece-move-timing";
import { defineSoundTakes } from "@/games/tsume-shogi/ui/sound-takes";
import {
  cancelPendingSounds,
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const attackerMoveSounds = defineSoundTakes([
  defineSoundEffect(pieceMovedSoundUrl),
  defineSoundEffect(pieceMoved2SoundUrl),
  defineSoundEffect(pieceMoved3SoundUrl),
]);

const defenderReplySounds = defineSoundTakes([
  defineSoundEffect(pieceRepliedSoundUrl),
  defineSoundEffect(pieceReplied2SoundUrl),
]);

const refutedSound = defineSoundEffect(refutedSoundUrl);

const rejectedSound = defineSoundEffect(rejectedSoundUrl);

const clearedResonanceSound = defineSoundEffect(clearedResonanceSoundUrl);

const tsumeShogiSounds: readonly SoundEffect[] = [
  ...attackerMoveSounds.takes,
  ...defenderReplySounds.takes,
  refutedSound,
  rejectedSound,
  clearedResonanceSound,
];

function playOperationSound(
  operation: TsumeShogiOperation,
  lastMove: TsumeShogiMove | null,
) {
  const landingMs =
    lastMove && !prefersReducedMotion() ? getTsumeShogiLandingMs(lastMove) : 0;
  switch (operation.type) {
    case "moved":
      playSound(attackerMoveSounds.pick(), {
        variation: REPEATED_SOUND_VARIATION,
      });
      return;
    case "replied":
      playSound(defenderReplySounds.pick(), {
        delayMs: landingMs,
        variation: REPEATED_SOUND_VARIATION,
      });
      return;
    case "refuted":
      playSound(refutedSound, { delayMs: landingMs });
      return;
    case "rejected":
      // 動きを減らす設定でも、駒を寄せる代わりに駒の地を変えて返すので鳴らす。
      playSound(rejectedSound);
      return;
  }
}

export function useTsumeShogiSoundEffects(
  operation: TsumeShogiOperation | null,
  progress: GameProgress,
  lastMove: TsumeShogiMove | null,
) {
  usePrepareSoundEffects(tsumeShogiSounds);
  const hasOperation = operation !== null;
  // 応手の音は駒が着くまで待って鳴るので、待つ間に盤を戻すか離れたら取りやめる。
  useLayoutEffect(() => {
    if (hasOperation) {
      return cancelPendingSounds;
    }
  }, [hasOperation]);
  useOperationSound(operation, (played) =>
    playOperationSound(played, lastMove),
  );
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedResonanceSound, {
        delayMs: CLEAR_LEAD_MS,
      });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearedResonanceSound);
      },
    },
  );
}
