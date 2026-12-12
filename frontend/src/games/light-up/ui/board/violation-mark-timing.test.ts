import {
  clueStateTimingClassName,
  VIOLATION_MARK_DELAY_MS,
  violationMarkTimingClassName,
} from "@/games/light-up/ui/board/violation-mark-timing";

describe("violationMarkTimingClassName", () => {
  test("違反の赤を、決めた時間だけ待ってから出すこと", () => {
    const className = violationMarkTimingClassName;

    expect(className).toContain(
      `group-data-violated:delay-[${VIOLATION_MARK_DELAY_MS}ms]`,
    );
  });
});

describe("clueStateTimingClassName", () => {
  const delays = [
    ["多すぎる数字の赤", "violated"],
    ["ちょうどの数字の薄さ", "exact"],
  ] as const;

  test.each(delays)("%s を、決めた時間だけ待ってから出すこと", (_, state) => {
    const className = clueStateTimingClassName;

    expect(className).toContain(
      `group-data-${state}:delay-[${VIOLATION_MARK_DELAY_MS}ms]`,
    );
  });
});
