import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  cancelPendingSounds,
  prepareSoundEffects,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

// 初回の操作で音を出せるよう、効果音を先に読み込む。
export function usePrepareSoundEffects(sounds: readonly SoundEffect[]): void {
  useEffect(() => {
    prepareSoundEffects(sounds);
  }, [sounds]);
}

// 復元した操作と新しい操作を区別するため、id は操作ごとに増やす。
export type SoundOperation = {
  id: number;
};

export function getNextOperationId(
  ...restoredOperations: readonly (SoundOperation | null)[]
): number {
  // 開き直したプレイは読み戻した知らせも描くので、同じ知らせとして読み飛ばされないよう、その続きから数える。
  return (
    Math.max(
      -1,
      ...restoredOperations.map((operation) => operation?.id ?? -1),
    ) + 1
  );
}

export function useOperationSound<Operation extends SoundOperation>(
  operation: Operation | null,
  playOperationSound: (operation: Operation) => void,
): void {
  const playedOperationIdRef = useRef(operation?.id ?? null);
  // 毎回作り直すコールバックでも操作の知らせを受ける effect を再実行しないため。
  const play = useEffectEvent(playOperationSound);

  // 操作が成立したかは、プレイフックが session を更新した後の描画で初めて分かるので、
  // 盤面の操作のイベントハンドラでは鳴らせない。盤面の変化を描くのと同じ時に鳴らす。
  useLayoutEffect(() => {
    if (!operation || playedOperationIdRef.current === operation.id) {
      return;
    }
    playedOperationIdRef.current = operation.id;
    play(operation);
  }, [operation]);
}

type ClearSoundOptions = {
  playReducedMotionClearSound?: () => void;
};

export function useClearSound(
  progress: GameProgress,
  playClearSound: () => void,
  { playReducedMotionClearSound }: ClearSoundOptions = {},
): void {
  const previousProgressRef = useRef(progress);
  const play = useEffectEvent(function playForMotionPreference() {
    if (prefersReducedMotion()) {
      playReducedMotionClearSound?.();
    } else {
      playClearSound();
    }
  });

  // 演出の途中で画面を離れるか遊び直した後に、残りの音を鳴らさない。
  // 結果の画面が鳴らす音まで取り消さないよう、次の画面の effect より先に働く useLayoutEffect で取り消す。
  useLayoutEffect(() => {
    if (progress === "clearing") {
      return cancelPendingSounds;
    }
  }, [progress]);

  // クリアは盤面操作の結果として session が変わった描画で初めて分かるので、イベントハンドラでは鳴らせない。
  useLayoutEffect(() => {
    const previousProgress = previousProgressRef.current;
    previousProgressRef.current = progress;
    if (previousProgress === "playing" && progress === "clearing") {
      play();
    }
  }, [progress]);
}
