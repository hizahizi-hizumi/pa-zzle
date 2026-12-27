import type { GamePictogramSource } from "@/components/GamePictogram";

export const sampleSilhouette = "<svg></svg>";

export const samplePictogram = {
  svg: "<svg></svg>",
  groundDesign: { pictogramColor: "#08f", lineColor: "#024" },
} as const satisfies GamePictogramSource;
