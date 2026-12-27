import {
  rimTimingClassName,
  STATE_MARK_DELAY_MS,
  stateMarkTimingClassName,
} from "@/games/pearl-loop/ui/board/state-mark-timing";

describe("知らせを出すクラス名", () => {
  test.each([
    ["枝分かれ", stateMarkTimingClassName],
    ["真珠の縁取り", rimTimingClassName],
  ])("%sの知らせを、決めた時間だけ待ってから出すこと", (_, timing) => {
    const className = timing;

    expect(className).toContain(`data-marked:delay-[${STATE_MARK_DELAY_MS}ms]`);
  });
});
