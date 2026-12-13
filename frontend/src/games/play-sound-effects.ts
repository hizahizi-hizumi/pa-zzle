import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  prepareSoundEffects,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

export function usePrepareSoundEffects(sounds: readonly SoundEffect[]): void {
  useEffect(() => {
    prepareSoundEffects(sounds);
  }, [sounds]);
}

export type SoundOperation = {
  id: number;
};

export function getNextOperationId(
  ...restoredOperations: readonly (SoundOperation | null)[]
): number {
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
  const play = useEffectEvent(playOperationSound);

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

  useLayoutEffect(() => {
    const previousProgress = previousProgressRef.current;
    previousProgressRef.current = progress;
    if (previousProgress === "playing" && progress === "clearing") {
      play();
    }
  }, [progress]);
}
