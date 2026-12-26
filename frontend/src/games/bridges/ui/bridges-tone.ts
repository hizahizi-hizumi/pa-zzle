import type { BridgesIslandStatus } from "@/games/bridges/puzzle/rules";

export const bridgesToneClassNames = {
  sea: "bg-[#8dbecb] dark:bg-[#18404f]",
  seaFill: "fill-[#8dbecb] dark:fill-[#18404f]",
  seaWave: "stroke-white/55 dark:stroke-[#d9f3f2]/35",
  gridDot: "fill-white/70 dark:fill-[#d9f3f2]/45",
  bridgeShadow: "stroke-[#1f5a63]/30 dark:stroke-black/40",
  bridgeRail: "stroke-[#5a361a] dark:stroke-[#94663a]",
  bridgeDeck: "stroke-[#9e6a3a] dark:stroke-[#c99358]",
  bridgeSeam: "stroke-[#5a361a]/45 dark:stroke-[#6e4523]/45",
  bridgeDeckLit: "stroke-[#e2b277] dark:stroke-[#eec48a]",
  bridgePost: "fill-[#5a361a] dark:fill-[#94663a]",
  blockingBridge: "stroke-[#ff5c7a] dark:stroke-[#ff7a91]",
  blockingCasing: "stroke-white dark:stroke-[#fff1f3]",
  guideCasing: "stroke-white/90 dark:stroke-[#06202b]/90",
  guide: "stroke-[#0f4466] dark:stroke-white",
  guideBand: "fill-[#0f4466]/15 dark:fill-white/12",
  guideGhost: "stroke-[#9e6a3a]/55 dark:stroke-[#c99358]/55",
  guideRemoval: "stroke-[#8dbecb]/75 dark:stroke-[#18404f]/75",
} as const;

export type BridgesIslandTone = {
  land: string;
  outline: string;
  clue: string;
  rim?: string;
};

const islandOutline = "stroke-[#163843] dark:stroke-[#0b1d24]";

export const bridgesIslandTones: Readonly<
  Record<BridgesIslandStatus, BridgesIslandTone>
> = {
  short: {
    land: "fill-[#f7e8c6] dark:fill-[#d8c49a]",
    outline: islandOutline,
    clue: "fill-[#163843] dark:fill-[#10262d]",
  },
  exact: {
    land: "fill-[#2a7f26] dark:fill-[#5aac45]",
    outline: islandOutline,
    clue: "fill-white dark:fill-[#0b2e13]",
  },
  over: {
    land: "fill-[#a8243e] dark:fill-[#a8324c]",
    outline: islandOutline,
    rim: "stroke-[#ffd6dc]",
    clue: "fill-white",
  },
};
