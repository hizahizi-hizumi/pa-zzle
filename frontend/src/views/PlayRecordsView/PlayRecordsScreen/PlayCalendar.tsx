import { useMemo } from "react";
import type { PlayCalendarWeek } from "@/features/records/play-timeline";
import { ZukanPieceBoard } from "@/features/zukan/ui/ZukanPieceBoard";
import { arrangePlayCalendarAmounts } from "@/views/PlayRecordsView/PlayRecordsScreen/play-calendar-layout";

type PlayCalendarProps = {
  oldestFirstWeeks: readonly PlayCalendarWeek[];
  label: string;
};

export function PlayCalendar({ oldestFirstWeeks, label }: PlayCalendarProps) {
  const amounts = useMemo(
    () => arrangePlayCalendarAmounts(oldestFirstWeeks),
    [oldestFirstWeeks],
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="w-full max-w-md border-(length:--border-width-frame) bg-frame-mat p-2 [border-color:var(--frame-edge-sides)] shadow-frame"
    >
      <div className="border border-[#cdd2d4]">
        <ZukanPieceBoard
          amounts={amounts}
          columnCount={oldestFirstWeeks.length}
        />
      </div>
    </div>
  );
}
