import { renderHook } from "@testing-library/react";

import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { useNoticeAnimation } from "@/games/line-connect/ui/board/use-notice-animation";

const connected: LineConnectPlayNotice = {
  id: 3,
  change: "connected",
  line: 0,
};

describe("useNoticeAnimation", () => {
  const targetRef = { current: null };
  const animate = vi.fn();
  let rerender: (notice: LineConnectPlayNotice | null) => void;

  beforeEach(() => {
    animate.mockClear();
    ({ rerender } = renderHook(
      (notice: LineConnectPlayNotice | null) =>
        useNoticeAnimation(targetRef, notice, animate),
      { initialProps: connected as LineConnectPlayNotice | null },
    ));
  });

  const cases = [
    ["開き直した盤面に残る知らせでは動かさない", connected, 0],
    ["同じ変化でも、新しい知らせなら動かす", { ...connected, id: 4 }, 1],
    ["待ったでは動かさない", { id: 4, change: "undone" }, 0],
  ] as const;

  test.each(cases)("%sこと", (_, notice, expected) => {
    rerender(notice);
    const callCount = animate.mock.calls.length;

    expect(callCount).toBe(expected);
  });
});
