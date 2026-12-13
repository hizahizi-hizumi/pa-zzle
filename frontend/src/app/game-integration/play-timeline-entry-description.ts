import type { ZukanNumber } from "@/features/zukan/zukan-number";

export type PlayTimelineEntryDescription = {
  gameName: string;
  pictogramSvg: string;
  levelLabel: string | null;
  zukanNumber: ZukanNumber | null;
  score: number | null;
};
