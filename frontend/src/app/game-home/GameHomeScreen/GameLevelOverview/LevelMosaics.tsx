import { useState } from "react";
import { ZukanLevelMosaic } from "@/app/game-home/GameHomeScreen/GameLevelOverview/LevelMosaics/ZukanLevelMosaic";
import type { GameLevelSummary } from "@/app/game-home/GameHomeScreen/game-level-summary";
import { Button } from "@/components/ui/button";
import { type DifficultyLevel, getDifficultyLabel } from "@/games/difficulty";

type LevelMosaicsProps = {
  levels: readonly GameLevelSummary[];
  openDifficulty: DifficultyLevel;
  readOpenSheetColumnCount: () => number;
  onChooseLevel: (difficulty: DifficultyLevel) => void;
};

export function LevelMosaics({
  levels,
  openDifficulty,
  readOpenSheetColumnCount,
  onChooseLevel,
}: LevelMosaicsProps) {
  const [columnCount] = useState(readOpenSheetColumnCount);
  return (
    <ul className="grid grid-cols-5 gap-3">
      {levels.map(
        ({ difficulty, problemCount, shownSolvedCount, shownStatuses }) => (
          <li key={difficulty} className="min-w-0">
            <Button
              type="button"
              variant="bare"
              size="level-mosaic"
              aria-current={difficulty === openDifficulty ? "true" : undefined}
              onClick={() => onChooseLevel(difficulty)}
            >
              <ZukanLevelMosaic
                shownStatuses={shownStatuses}
                columnCount={columnCount}
              />
              <span className="border-b-(length:--border-width-strong) border-transparent text-meta text-foreground group-aria-[current=true]/button:border-foreground group-aria-[current=true]/button:font-bold">
                {getDifficultyLabel(difficulty)}
              </span>
              <span className="text-meta text-muted-foreground tabular-nums">
                <span aria-hidden="true">
                  {shownSolvedCount}/{problemCount}
                </span>
                <span className="sr-only">
                  、{problemCount}問中{shownSolvedCount}問を解いた
                </span>
              </span>
            </Button>
          </li>
        ),
      )}
    </ul>
  );
}
