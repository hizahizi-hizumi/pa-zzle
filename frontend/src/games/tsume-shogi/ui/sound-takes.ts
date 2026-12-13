import type { SoundEffect } from "@/lib/audio/sound-effects";

/**
 * 同じ音を録り直した複数のテイク。鳴らすたびに `pick` で1本を選び、直前に選んだテイクは続けて選ばない。
 * 回数の多い操作の音を、共通の揺らぎだけでなく録音の違いでも変えるために使う。
 */
export type SoundTakes = {
  readonly takes: readonly [SoundEffect, ...SoundEffect[]];
  pick(): SoundEffect;
};

export function defineSoundTakes(
  takes: readonly [SoundEffect, ...SoundEffect[]],
): SoundTakes {
  let previousIndex: number | null = null;
  return {
    takes,
    pick() {
      previousIndex = pickTakeIndex(takes.length, previousIndex, Math.random());
      return takes[previousIndex] ?? takes[0];
    },
  };
}

function pickTakeIndex(
  takeCount: number,
  previousIndex: number | null,
  random: number,
): number {
  if (previousIndex === null || takeCount < 2) {
    return Math.floor(random * takeCount);
  }
  const indexAmongOthers = Math.floor(random * (takeCount - 1));
  return indexAmongOthers < previousIndex
    ? indexAmongOthers
    : indexAmongOthers + 1;
}

export const _private = { pickTakeIndex };
