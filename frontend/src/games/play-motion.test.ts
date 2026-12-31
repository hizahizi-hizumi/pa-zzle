import {
  animateClearChange,
  CLEAR_CHANGE_END_MS,
  getMoveMs,
  MOVE_MS,
} from "@/games/play-motion";

describe("getMoveMs", () => {
  test.each([
    ["隣へ動く物は、近い所の時間で動かすこと", 40, MOVE_MS],
    ["離れた所へ動く物ほど、時間をかけること", 200, 480],
    ["盤の端から端まででも、長引かせないこと", 2_000, 640],
  ])("%s", (_, distancePx, expected) => {
    const durationMs = getMoveMs(distancePx);

    expect(durationMs).toBe(expected);
  });
});

describe("animateClearChange", () => {
  const element = document.createElement("div");
  const animate = vi.fn(() => ({}) as Animation);

  beforeEach(() => {
    animate.mockClear();
    element.animate = animate as unknown as typeof element.animate;
  });

  test("最後の1手が落ち着いてから始め、どの物も同じ時刻に終えること", () => {
    const animations = animateClearChange(
      element,
      { opacity: 1 },
      { opacity: 0 },
    );

    const [keyframes, options] = animate.mock.calls[0] as unknown as [
      Keyframe[],
      { delay: number; duration: number; fill: string },
    ];
    expect(animations).toHaveLength(1);
    expect(keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(options.delay + options.duration).toBe(CLEAR_CHANGE_END_MS);
    expect(options.fill).toBe("both");
  });

  test("動かせない環境では、何も動かさないこと", () => {
    const animations = animateClearChange(null, { opacity: 1 }, { opacity: 0 });

    expect(animations).toEqual([]);
  });
});
