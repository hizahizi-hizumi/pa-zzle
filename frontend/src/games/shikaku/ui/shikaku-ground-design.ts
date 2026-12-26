import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/shikaku/assets/ground-motif.svg";

export const shikakuGroundDesign = {
  motifUrl,
  groundColor: "#b7c9db",
  lineColor: "#235080",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    // 何マスの四角かを数えられるよう、紙と床の上で読める濃さにする。
    rule: "color-mix(in oklab, transparent 55%, var(--play-line-color))",
    done: "color-mix(in oklab, transparent 22%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
