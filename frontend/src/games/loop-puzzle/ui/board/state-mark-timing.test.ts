import {
  STATE_MARK_DELAY_MS,
  stateMarkTimingClassName,
} from "@/games/loop-puzzle/ui/board/state-mark-timing";

describe("stateMarkTimingClassName", () => {
  test("数字と枝分かれの知らせを、決めた時間だけ待ってから出すこと", () => {
    const className = stateMarkTimingClassName;

    expect(className).toContain(`data-marked:delay-[${STATE_MARK_DELAY_MS}ms]`);
  });
});
