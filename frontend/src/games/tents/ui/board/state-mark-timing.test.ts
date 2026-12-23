import {
  lineStateTimingClassName,
  STATE_MARK_DELAY_MS,
  violationMarkTimingClassName,
} from "@/games/tents/ui/board/state-mark-timing";

describe("violationMarkTimingClassName", () => {
  test("違反の赤を、決めた時間だけ待ってから出すこと", () => {
    const className = violationMarkTimingClassName;

    expect(className).toContain(
      `group-data-violated:delay-[${STATE_MARK_DELAY_MS}ms]`,
    );
  });
});

describe("lineStateTimingClassName", () => {
  const delays = [
    ["多すぎる数字の赤", "violated"],
    ["そろった数字の薄さ", "exact"],
  ] as const;

  test.each(delays)("%s を、決めた時間だけ待ってから出すこと", (_, state) => {
    const className = lineStateTimingClassName;

    expect(className).toContain(
      `data-${state}:delay-[${STATE_MARK_DELAY_MS}ms]`,
    );
  });
});
