import {
  cameraStateTimingClassName,
  clueStateTimingClassName,
  VIOLATION_MARK_DELAY_MS,
  violatedFaceTimingClassName,
} from "@/games/light-up/ui/board/violation-mark-timing";

describe("違反したカメラとマス", () => {
  const classNames = [
    ["カメラの赤", cameraStateTimingClassName],
    ["マスの赤い面", violatedFaceTimingClassName],
  ] as const;

  test.each(classNames)(
    "%s を、決めた時間だけ待ってから出すこと",
    (_, className) => {
      expect(className).toContain(
        `group-data-violated:delay-[${VIOLATION_MARK_DELAY_MS}ms]`,
      );
    },
  );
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
