import { rimTimingClassName } from "@/games/pearl-loop/ui/board/rim-timing";
import { STATE_MARK_DELAY_MS } from "@/games/violation-mark-timing";

describe("rimTimingClassName", () => {
  test("真珠の縁取りを、決めた時間だけ待ってから出すこと", () => {
    const className = rimTimingClassName;

    expect(className).toContain(`data-marked:delay-[${STATE_MARK_DELAY_MS}ms]`);
  });
});
