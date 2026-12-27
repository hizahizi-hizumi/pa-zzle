import type { GamePictogramSource } from "@/components/GamePictogram";
import type { ZukanNumber } from "@/features/zukan/zukan-number";

export type PlayTimelineEntryDescription = {
  gameName: string;
  pictogram: GamePictogramSource;
  levelLabel: string | null;
  zukanNumber: ZukanNumber | null;
  score: number | null;
};
