import { playPartStyles } from "@/components/play-part-styles";
import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";

export const bridgesToneClassNames = {
  /** 共通の点の色では、島と橋より点の並びが目に入るので、薄くする。 */
  gridDot: "fill-play-rule",
  bridgeDeck: "stroke-play-own",
  bridgeDeckLit: "stroke-[color-mix(in_oklab,var(--play-own-color)_72%,black)]",
  islandLit: "fill-[color-mix(in_oklab,var(--play-own-color)_72%,black)]",
  blockingBridge: "stroke-play-wrong",
  guide: "fill-none stroke-play-line",
  guideOnPlank: "fill-none stroke-play-touch",
  guideCasing: "fill-none stroke-white/90",
  openLane: "fill-white/45",
  guideGhost: "stroke-play-own/55",
  guideRemoval: "stroke-play-ground/75",
} as const;

export type BridgesIslandTone = {
  land: string;
  clue: string;
  rim?: string;
};

export const bridgesIslandTones: Readonly<
  Record<BridgesIslandStatus, BridgesIslandTone>
> = {
  short: {
    land: playPartStyles.touch,
    clue: playPartStyles.given,
  },
  exact: {
    // 背景の上で本数のそろった島と、上に載る白い数字の両方を読める濃さにする。
    land: "fill-[color-mix(in_oklab,var(--play-ground-color)_38%,var(--play-line-color))]",
    clue: playPartStyles.onFilledFace,
  },
  over: {
    land: playPartStyles.wrongFace,
    rim: "stroke-play-touch",
    clue: playPartStyles.onFilledFace,
  },
};
