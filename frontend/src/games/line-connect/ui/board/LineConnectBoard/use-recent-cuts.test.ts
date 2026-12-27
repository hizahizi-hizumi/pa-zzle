import { cleanup, renderHook } from "@testing-library/react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { useRecentCuts } from "@/games/line-connect/ui/board/LineConnectBoard/use-recent-cuts";

type Notice = LineConnectPlayNotice | null;

const firstCut = { line: 1, route: [4, 5, 6], brokenCells: [5] };
const cutNotice: Notice = {
  id: 1,
  change: "cut",
  cuts: [firstCut],
  line: 0,
  head: 5,
};

afterEach(cleanup);

describe("useRecentCuts", () => {
  describe("線を切った盤面の場合", () => {
    let result: { current: ReturnType<typeof useRecentCuts> };
    let rerender: (notice: Notice) => void;

    beforeEach(() => {
      ({ result, rerender } = renderHook(
        (notice: Notice) => useRecentCuts(notice),
        { initialProps: null as Notice },
      ));
      rerender(cutNotice);
    });

    const otherCut = { line: 2, route: [8, 9, 10], brokenCells: [9] };
    const cutAgain = { ...firstCut, brokenCells: [6] };
    const cases = [
      [
        "続けて延ばしても、切れ方を残す",
        { id: 2, change: "extended", line: 0, head: 6 },
        [{ ...firstCut, noticeId: 1 }],
      ],
      [
        "続けて別の線を切ると、両方の切れ方を残す",
        { id: 2, change: "cut", cuts: [otherCut], line: 0, head: 9 },
        [
          { ...firstCut, noticeId: 1 },
          { ...otherCut, noticeId: 2 },
        ],
      ],
      [
        "同じ線をもう一度切ると、新しい切れ方に替える",
        { id: 2, change: "cut", cuts: [cutAgain], line: 0, head: 6 },
        [{ ...cutAgain, noticeId: 2 }],
      ],
      ["待ったをすると、残さない", { id: 2, change: "undone" }, []],
      ["盤面を戻すか次の問題へ移ると、残さない", null, []],
    ] as const;

    test.each(cases)("%sこと", (_, notice, expected) => {
      rerender(notice);

      expect(result.current).toEqual(expected);
    });
  });

  describe("切った知らせの残る盤面を開き直した場合", () => {
    test("前の切れ方を持たないこと", () => {
      const { result } = renderHook(() => useRecentCuts(cutNotice));

      expect(result.current).toEqual([]);
    });
  });
});
