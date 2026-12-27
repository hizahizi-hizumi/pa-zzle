import type { GamePictogramSource } from "@/components/GamePictogram";

export const samplePictogram = {
  svg: "<svg></svg>",
  groundDesign: { pictogramColor: "#08f" },
} as const satisfies GamePictogramSource;
