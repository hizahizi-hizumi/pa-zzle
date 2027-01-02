import {
  animateClearVanish,
  CLEAR_CHANGE_END_MS,
  CLEAR_LEAD_MS,
} from "@/games/play-motion";

describe("animateClearVanish", () => {
  const element = document.createElement("div");
  const animate = vi.fn(() => ({}) as Animation);

  beforeEach(() => {
    animate.mockClear();
    element.animate = animate as unknown as typeof element.animate;
  });

  function readOptions() {
    const [, options] = animate.mock.calls[0] as unknown as [
      Keyframe[],
      { delay: number; duration: number; fill: string },
    ];
    return options;
  }

  test("最後の1手が落ち着いてから始め、どの物も同じ時刻に終えること", () => {
    const animations = animateClearVanish(element);

    const options = readOptions();
    expect(animations).toHaveLength(1);
    expect(options.delay).toBe(CLEAR_LEAD_MS);
    expect(options.delay + options.duration).toBe(CLEAR_CHANGE_END_MS);
    expect(options.fill).toBe("both");
  });

  test("最後の1手が後で打たれるときは、その分だけ遅らせること", () => {
    animateClearVanish(element, 2_000);

    expect(readOptions().delay).toBe(2_000 + CLEAR_LEAD_MS);
  });

  test("動かせない環境では、何も動かさないこと", () => {
    const animations = animateClearVanish(null);

    expect(animations).toEqual([]);
  });
});
