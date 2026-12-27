import { XIcon } from "lucide-react";
import { useId } from "react";
import { LevelMosaics } from "@/app/game-home/GameHomeScreen/GameLevelOverview/LevelMosaics";
import type { GameLevelSummary } from "@/app/game-home/GameHomeScreen/game-level-summary";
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
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { DifficultyLevel } from "@/games/difficulty";

type GameLevelOverviewProps = GameHomeLayerControl & {
  levels: readonly GameLevelSummary[];
  openDifficulty: DifficultyLevel;
  readOpenSheetColumnCount: () => number;
  onChooseLevel: (difficulty: DifficultyLevel) => void;
};

const TITLE = "全レベル";

export function GameLevelOverview({
  open,
  onOpenChange,
  anchorRef,
  levels,
  openDifficulty,
  readOpenSheetColumnCount,
  onChooseLevel,
}: GameLevelOverviewProps) {
  const isSheet = useHeaderLayerSheet();
  const titleId = useId();

  function chooseLevel(difficulty: DifficultyLevel) {
    onOpenChange(false);
    if (difficulty !== openDifficulty) onChooseLevel(difficulty);
  }

  // 中身は開いたときだけ描き、問題選択を開くまでの時間を延ばさない。
  const mosaics = (
    <LevelMosaics
      levels={levels}
      openDifficulty={openDifficulty}
      readOpenSheetColumnCount={readOpenSheetColumnCount}
      onChooseLevel={chooseLevel}
    />
  );

  if (isSheet) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          layout="sections"
          showCloseButton={false}
          aria-describedby={undefined}
        >
          <SheetHeader layout="inline">
            <SheetTitle>{TITLE}</SheetTitle>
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
          <div className="min-h-0 overflow-y-auto px-4 pt-1 pb-[max(--spacing(5),env(safe-area-inset-bottom))]">
            {mosaics}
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
          <h2 id={titleId} className="font-semibold">
            {TITLE}
          </h2>
          {mosaics}
        </div>
      </PopoverContent>
    </Popover>
  );
}
