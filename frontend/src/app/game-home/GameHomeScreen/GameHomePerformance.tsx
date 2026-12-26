import { XIcon } from "lucide-react";
import { useId } from "react";
import type { GameHomeLayerControl } from "@/app/game-home/GameHomeScreen/use-game-home-layers";
import { useHeaderLayerSheet } from "@/app/game-home/GameHomeScreen/use-header-layer-sheet";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { PlayRecord } from "@/features/records/play-record";
import { PlayRecordsPerformance } from "@/features/records/ui/PlayRecordsPerformance";
import type { PlayRecordDisplayDefinition } from "@/features/records/ui/play-record-display";
import { type DifficultyLevel, getDifficultyLabel } from "@/games/difficulty";

type GameHomePerformanceProps = GameHomeLayerControl & {
  allRecords: readonly PlayRecord[];
  playRecordDisplay: PlayRecordDisplayDefinition;
  difficulty: DifficultyLevel;
};

export function GameHomePerformance({
  allRecords,
  playRecordDisplay,
  difficulty,
  open,
  onOpenChange,
  anchorRef,
}: GameHomePerformanceProps) {
  const isSheet = useHeaderLayerSheet();
  const titleId = useId();
  const levelLabel = getDifficultyLabel(difficulty);
  // 中身は開いたときだけ描き、ゲームのホームを開くまでの時間を延ばさない。
  const performance = (
    <PlayRecordsPerformance
      records={allRecords}
      display={playRecordDisplay}
      comparisonKey={difficulty}
    />
  );

  if (isSheet) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" layout="sections" showCloseButton={false}>
          <SheetHeader layout="inline">
            <div className="flex items-baseline gap-2">
              <SheetTitle>成績</SheetTitle>
              <SheetDescription>{levelLabel}</SheetDescription>
            </div>
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon"
                touchTarget="expanded"
                aria-label="閉じる"
              >
                <XIcon aria-hidden="true" />
              </Button>
            </SheetClose>
          </SheetHeader>
          <div className="min-h-0 overflow-y-auto px-4 pb-[max(--spacing(4),env(safe-area-inset-bottom))]">
            {performance}
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent align="end" size="wide" aria-labelledby={titleId}>
        <div className="grid gap-3">
          <div className="flex items-baseline gap-2">
            <h2 id={titleId} className="font-semibold">
              成績
            </h2>
            <p className="text-supporting text-muted-foreground">
              {levelLabel}
            </p>
          </div>
          {performance}
        </div>
      </PopoverContent>
    </Popover>
  );
}
