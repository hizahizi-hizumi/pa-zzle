import { createCellLightKeyframes } from "@/games/reflection/ui/board/light-timing";

describe("createCellLightKeyframes", () => {
  const cases = [
    ["光を入れた所から伸ばすとき", 0, [0.5, 0.75]],
    ["途中から伸ばすとき", 0.5, [0, 0.5]],
  ] as const;

  test.each(cases)(
    "%sは、4マスの光路の3マス目を、光の先が通り抜ける間に灯すこと",
    (_, startProgress, expected) => {
      const keyframes = createCellLightKeyframes(0.125, 0.625, startProgress);

      expect(keyframes.flatMap(({ offset }) => offset ?? [])).toEqual(expected);
    },
  );
});
