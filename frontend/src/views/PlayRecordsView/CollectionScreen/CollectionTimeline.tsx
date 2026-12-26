import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { GamePictogramPlate } from "@/components/GamePictogramPlate";
import { getGameResultStyle } from "@/components/game-result-style";
import { Button } from "@/components/ui/button";
import type {
  CollectionActivity,
  CollectionJourney,
} from "@/features/collection/collection";
import { gameResultLevelsAscending } from "@/games/result";
import { formatCollectionMonth } from "@/views/PlayRecordsView/CollectionScreen/format-collection-month";
import { WallLabel } from "@/views/PlayRecordsView/WallLabel";

const levels = gameResultLevelsAscending;
const pageSize = 6;

type CollectionTimelineProps = {
  journey: CollectionJourney;
  catalog: readonly GameCatalogEntry[];
  period: number;
  selectedId: string;
  onPeriodChange: (period: number) => void;
  onGameSelect: (id: string) => void;
};

export function CollectionTimeline({
  journey,
  catalog,
  period,
  selectedId,
  onPeriodChange,
  onGameSelect,
}: CollectionTimelineProps) {
  const [showAll, setShowAll] = useState(false);
  const selectedInfo = catalog.find(({ id }) => id === selectedId);
  const selectedActivity = journey.activity[selectedId]?.[period];
  const visibleGames = showAll
    ? catalog
    : catalog.filter(({ id }) => id === selectedId);
  const rows = visibleGames.map((info) => ({
    info,
    changes: journey.activity[info.id] ?? [],
  }));
  const maxAdded = Math.max(
    1,
    ...catalog.flatMap(({ id }) =>
      (journey.activity[id] ?? []).map(({ added }) => added),
    ),
  );
  const months = journey.periods;
  const activeMonth = months[period];
  const pageFromEnd = Math.floor((months.length - 1 - period) / pageSize);
  const pageEnd = months.length - pageFromEnd * pageSize;
  const pageStart = Math.max(0, pageEnd - pageSize);
  const visibleMonths = months.slice(pageStart, pageEnd);
  const first = visibleMonths[0];
  const last = visibleMonths.at(-1);
  const rangeLabel =
    first && last
      ? first.key === last.key
        ? formatCollectionMonth(first)
        : first.year === last.year
          ? `${first.year}年${first.month}〜${last.month}月`
          : `${first.year}年${first.month}月〜${last.year}年${last.month}月`
      : "";

  return (
    <section className="mt-8" aria-label="時間ごとの積み重ね">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-heading">遊んだ時期</h3>
        <div className="flex items-center gap-1">
          {period !== months.length - 1 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onPeriodChange(months.length - 1)}
            >
              最新へ
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={showAll}
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll ? "閉じる" : "全ゲームを見る"}
          </Button>
        </div>
      </div>
      <WallLabel>
        <div className="mb-2 flex items-center justify-between gap-2">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="前の6か月"
            disabled={pageStart === 0}
            onClick={() => onPeriodChange(pageStart - 1)}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <span className="text-meta font-medium tabular-nums">
            {rangeLabel}
          </span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="次の6か月"
            disabled={pageEnd === months.length}
            onClick={() =>
              onPeriodChange(
                Math.min(months.length - 1, pageEnd + pageSize - 1),
              )
            }
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        {/* 全ゲームの表は画面より長いので、下の行を選んでも数と月が見えるよう、上の端に留める。 */}
        <div className="sticky top-[env(safe-area-inset-top)] z-1 -mt-2 bg-card py-2">
          {selectedInfo && selectedActivity && (
            <div
              className="mb-2 flex flex-col gap-x-5 text-supporting sm:flex-row sm:items-baseline"
              role="region"
              aria-label="選択中の期間とゲームの記録"
              aria-live="polite"
            >
              <span className="font-semibold">
                {selectedInfo.name} ·{" "}
                {activeMonth ? formatCollectionMonth(activeMonth) : null}
              </span>
              <span className="flex gap-x-5 text-muted-foreground tabular-nums">
                <span>
                  初クリア{" "}
                  <strong className="text-foreground">
                    {selectedActivity.added}問
                  </strong>
                </span>
                <span>
                  評価アップ{" "}
                  <strong className="text-foreground">
                    {selectedActivity.raised}問
                  </strong>
                </span>
              </span>
            </div>
          )}
          <div className="grid grid-cols-[2.75rem_repeat(6,minmax(0,1fr))] gap-1 text-center text-[10px] sm:grid-cols-[11rem_repeat(6,minmax(0,1fr))] sm:text-xs">
            <span />
            {visibleMonths.map((month, index) => (
              <button
                type="button"
                key={month.key}
                className={`min-w-0 rounded-sm py-2 font-medium outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring ${period === pageStart + index ? "bg-background text-foreground ring-1 ring-ring" : "text-muted-foreground hover:bg-background/60"}`}
                aria-pressed={period === pageStart + index}
                aria-label={`${formatCollectionMonth(month)}の時点を見る`}
                onClick={() => onPeriodChange(pageStart + index)}
              >
                {month.month}月
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-1">
          {rows.map(({ info, changes }) => (
            <div
              key={info.id}
              className={`grid grid-cols-[2.75rem_repeat(6,minmax(0,1fr))] gap-1 rounded-sm p-0.5 sm:grid-cols-[11rem_repeat(6,minmax(0,1fr))] ${selectedId === info.id ? "bg-background/65" : ""}`}
            >
              <button
                type="button"
                aria-label={`${info.name}を選択`}
                aria-pressed={selectedId === info.id}
                onClick={() => onGameSelect(info.id)}
                className={`flex min-w-0 items-center justify-center rounded-sm py-1 outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring sm:justify-start sm:gap-2 sm:px-1 ${selectedId === info.id ? "ring-1 ring-ring" : "hover:bg-background"}`}
              >
                <span className="block size-8 shrink-0">
                  <GamePictogramPlate svg={info.pictogramSvg} />
                </span>
                <span className="hidden truncate text-xs sm:block">
                  {info.name}
                </span>
              </button>
              {visibleMonths.map((month, index) => {
                const change: CollectionActivity | undefined =
                  changes[pageStart + index];
                const newCount = change?.added ?? 0;
                return (
                  <button
                    key={month.key}
                    type="button"
                    aria-label={`${info.name} ${formatCollectionMonth(month)}: 初クリア${newCount}問、評価アップ${change?.raised ?? 0}問`}
                    aria-pressed={
                      period === pageStart + index && selectedId === info.id
                    }
                    onClick={() => {
                      onGameSelect(info.id);
                      onPeriodChange(pageStart + index);
                    }}
                    className={`relative flex h-12 min-w-0 items-end rounded-[3px] px-1 py-1 outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring ${period === pageStart + index ? "bg-muted ring-1 ring-foreground/40" : "bg-muted hover:bg-accent"} ${pageStart + index > period ? "opacity-40" : ""}`}
                  >
                    <span className="flex h-full w-full flex-col-reverse gap-px overflow-hidden">
                      {levels.map((level) => {
                        const count = change?.addedByLevel[level] ?? 0;
                        return count > 0 ? (
                          <span
                            key={level}
                            className={`block w-full shrink-0 bg-current ${getGameResultStyle(level).fillColorClassName}`}
                            style={{
                              height: `${Math.max(1, (count / maxAdded) * 100)}%`,
                            }}
                          />
                        ) : null;
                      })}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </WallLabel>
    </section>
  );
}
