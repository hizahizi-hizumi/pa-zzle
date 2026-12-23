import { ZukanLevelMosaic } from "@/app/game-home/GameHomeScreen/GameLevelCards/ZukanLevelMosaic";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";
import { type DifficultyLevel, getDifficultyLabel } from "@/games/difficulty";

export type GameLevelCard = {
  difficulty: DifficultyLevel;
  problemCount: number;
  shownSolvedCount: number;
  shownStatuses: readonly ZukanProblemStatus[];
  columnCount: number;
  hasUnseenChanges: boolean;
};

type GameLevelCardsProps = {
  levels: readonly GameLevelCard[];
};

export function GameLevelCards({ levels }: GameLevelCardsProps) {
  return (
    <TabsList layout="frame-rail" aria-label="レベル" data-screen-content="">
      {levels.map(
        ({
          difficulty,
          problemCount,
          shownSolvedCount,
          shownStatuses,
          columnCount,
          hasUnseenChanges,
        }) => (
          <TabsTrigger
            key={difficulty}
            value={difficulty}
            data-difficulty={difficulty}
            className="group/level"
          >
            <span className="relative block landscape-phone:w-6 landscape-phone:flex-none">
              <ZukanLevelMosaic
                shownStatuses={shownStatuses}
                columnCount={columnCount}
              />
              {hasUnseenChanges && (
                <span
                  aria-hidden="true"
                  data-unseen-change-mark=""
                  className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-foreground ring-2 ring-background"
                />
              )}
            </span>
            <span className="flex flex-col text-meta whitespace-nowrap md:flex-row md:items-baseline md:justify-between md:gap-1 landscape-phone:flex-row landscape-phone:justify-center landscape-phone:gap-1">
              <span className="font-medium">
                {getDifficultyLabel(difficulty)}
              </span>
              <span className="font-normal text-muted-foreground tabular-nums">
                <span aria-hidden="true">
                  {shownSolvedCount}
                  <span className="max-[359px]:hidden">/{problemCount}</span>
                </span>
                <span className="sr-only">
                  、{problemCount}問中{shownSolvedCount}問を解いた
                </span>
                {hasUnseenChanges && (
                  <span className="sr-only">、前回から変化あり</span>
                )}
              </span>
            </span>
          </TabsTrigger>
        ),
      )}
    </TabsList>
  );
}
