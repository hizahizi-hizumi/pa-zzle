import type {
  PlayAmountLevel,
  PlayCalendarWeek,
} from "@/features/records/play-timeline";
import { arrangePlayCalendarAmounts } from "@/views/PlayRecordsView/PlayRecordsScreen/play-calendar-layout";

function createWeek(levels: (PlayAmountLevel | null)[]): PlayCalendarWeek {
  return levels.map((level, day) => ({ dayStart: day, level }));
}

describe("arrangePlayCalendarAmounts", () => {
  const weeks = [
    createWeek([1, 0, 0, 0, 0, 0, 2]),
    createWeek([3, 1, null, null, null, null, null]),
  ];

  test("週を列、曜日を行にして、まだ来ていない日を空き枠にして並べること", () => {
    const amounts = arrangePlayCalendarAmounts(weeks);

    expect(amounts).toEqual([1, 3, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0]);
  });
});
