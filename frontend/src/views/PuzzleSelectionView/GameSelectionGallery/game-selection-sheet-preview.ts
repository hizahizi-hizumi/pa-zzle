import type { ZukanSheetPreview } from "@/features/zukan/ui/zukan-sheet-preview";

export type GameSelectionSheetPreview = ZukanSheetPreview & {
  gameId: string;
  problemCount: number;
  difficulty: string;
};
