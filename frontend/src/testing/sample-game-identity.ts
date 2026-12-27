import type { GameIdentity } from "@/components/game-identity";
import { samplePictogram } from "@/testing/sample-pictogram";

export const sampleGameIdentity = {
  name: "テストパズル",
  svg: samplePictogram.svg,
  groundDesign: {
    ...samplePictogram.groundDesign,
    groundColor: "#8dbecb",
    lineColor: "#1b4f60",
    ownColor: "#a4541a",
  },
} as const satisfies GameIdentity;
