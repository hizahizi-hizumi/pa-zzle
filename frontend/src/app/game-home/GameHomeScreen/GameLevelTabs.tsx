import type { GameLevelSummary } from "@/app/game-home/GameHomeScreen/game-level-summary";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDifficultyLabel } from "@/games/difficulty";

type GameLevelTabsProps = {
  levels: readonly Omit<GameLevelSummary, "shownStatuses">[];
};

export function GameLevelTabs({ levels }: GameLevelTabsProps) {
  return (
    <TabsList variant="line" layout="game-levels" aria-label="レベル">
      <span
        aria-hidden="true"
        className="self-center pe-2 text-supporting text-muted-foreground lg:hidden"
      >
        レベル
      </span>
      {levels.map(
        ({ difficulty, problemCount, shownSolvedCount, hasUnseenChanges }) => (
          <TabsTrigger
            key={difficulty}
            value={difficulty}
            data-difficulty={difficulty}
            className="group/level"
          >
            <span className="relative border-b-(length:--border-width-strong) border-transparent py-1 whitespace-nowrap group-data-[state=active]/level:border-foreground">
              {/* 狭い画面には、5つの項目に「レベル」を繰り返す幅が無い。 */}
              <span className="max-lg:sr-only">
                {getDifficultyLabel(difficulty)}
              </span>
              <span aria-hidden="true" className="lg:hidden">
                {difficulty}
              </span>
              {hasUnseenChanges && (
                <span
                  aria-hidden="true"
                  data-unseen-change-mark=""
                  className="absolute top-0 -right-2 size-1.5 rounded-full bg-(--game-color)"
                />
              )}
            </span>
            {/* 狭い画面では場所が無いので、解いた数と全問の数は読み上げだけにする。 */}
            <span className="hidden text-meta font-normal text-muted-foreground tabular-nums lg:group-data-[state=active]/level:inline">
              <span aria-hidden="true">
                {shownSolvedCount}/{problemCount}
              </span>
            </span>
            <span className="sr-only">
              、{problemCount}問中{shownSolvedCount}問を解いた
              {hasUnseenChanges && "、前回から変化あり"}
            </span>
          </TabsTrigger>
        ),
      )}
    </TabsList>
  );
}
