import { playPartStyles } from "@/components/play-part-styles";
import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";

/** 線の太さは、盤面の大きさによらず画面の px でそろえる。 */
const screenPxStroke = "fill-none [vector-effect:non-scaling-stroke]";
const outline = `stroke-play-line stroke-(length:--border-width-play-line) ${screenPxStroke}`;

export const bridgesToneClassNames = {
  sea: "fill-play-ground",
  seaWave: "fill-none stroke-white/55",
  gridDot: "fill-white/72",
  bridgeShadow: "stroke-[#1f5a63]/30",
  bridgeRail: outline,
  bridgeDeck: "stroke-play-own",
  bridgeSeam: `stroke-[color-mix(in_oklab,var(--play-own-color)_72%,black)] stroke-1 ${screenPxStroke}`,
  bridgeDeckLit: "stroke-[#e2b277]",
  blockingBridge: "stroke-play-wrong",
  blockingCasing: "stroke-[#ffd9d2]",
  guide: "fill-none stroke-play-line",
  ropeCasing: "fill-none stroke-white/45",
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
    land: "fill-[#f6e4b6]",
    clue: playPartStyles.given,
  },
  exact: {
    land: "fill-[#2f7a43]",
    clue: `${playPartStyles.done} fill-white`,
  },
  over: {
    land: "fill-play-wrong",
    rim: "stroke-[#ffd9d2]",
    clue: `${playPartStyles.wrong} fill-white`,
  },
};
