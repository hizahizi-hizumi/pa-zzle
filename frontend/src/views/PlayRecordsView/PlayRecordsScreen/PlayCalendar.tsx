import { useMemo } from "react";
import type { PlayCalendarWeek } from "@/features/records/play-timeline";
import { ZukanPieceBoard } from "@/features/zukan/ui/ZukanPieceBoard";
import {
  getPlayCalendarPieceStatus,
  playCalendarPieceColors,
} from "@/views/PlayRecordsView/PlayRecordsScreen/play-calendar-appearance";

type PlayCalendarProps = {
  oldestFirstWeeks: readonly PlayCalendarWeek[];
  label: string;
};

const DAYS_PER_WEEK = 7;

export function PlayCalendar({ oldestFirstWeeks, label }: PlayCalendarProps) {
  const statuses = useMemo(
    () =>
      Array.from({ length: DAYS_PER_WEEK }, (_, day) =>
        oldestFirstWeeks.map((week) =>
          getPlayCalendarPieceStatus(week[day]?.level ?? null),
        ),
      ).flat(),
    [oldestFirstWeeks],
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="w-full max-w-md border-(length:--border-width-frame) bg-frame-mat p-2.5 [border-color:var(--frame-edge-sides)] shadow-frame"
    >
      <div className="relative border border-[#cdd2d4]">
        <ZukanPieceBoard
          statuses={statuses}
          columnCount={oldestFirstWeeks.length}
          pieceColors={playCalendarPieceColors}
        />
        <div
          className="absolute inset-0 grid grid-flow-col grid-rows-7"
          style={{
            gridTemplateColumns: `repeat(${oldestFirstWeeks.length}, minmax(0, 1fr))`,
          }}
        >
          {oldestFirstWeeks.flatMap((week) =>
            week.map(({ dayStart, level }) => (
              <span
                key={dayStart}
                data-day-start={dayStart}
                data-play-amount={level ?? undefined}
              />
            )),
          )}
        </div>
      </div>
    </div>
  );
}
