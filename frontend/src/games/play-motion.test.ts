import {
  animateClearChange,
  animateClearVanish,
  CLEAR_LEAD_MS,
} from "@/games/play-motion";

const element = document.createElement("div");
const animate = vi.fn(
  (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) =>
    ({}) as Animation,
);

beforeEach(() => {
  animate.mockClear();
  element.animate = animate as unknown as typeof element.animate;
});

describe("animateClearChange", () => {
  const from = { borderColor: "red" };
  const to = { borderColor: "transparent" };

  test("最後の1手が落ち着いてから、渡した姿へ変えて、そのまま残すこと", () => {
    const animations = animateClearChange(element, from, to);

    expect(animations).toHaveLength(1);
    expect(animate).toHaveBeenCalledWith(
      [from, to],
      expect.objectContaining({ delay: CLEAR_LEAD_MS, fill: "both" }),
    );
  });

  test("動かせない環境では、何も動かさないこと", () => {
    const animations = animateClearChange(null, from, to);

    expect(animations).toEqual([]);
  });
});

describe("animateClearVanish", () => {
  test("ほかの変化と同じ時刻に始めて同じ時刻に終え、薄くして消すこと", () => {
    animateClearChange(element, { opacity: 0 }, { opacity: 1 });
    animateClearVanish(element);

    const [[, changeTiming], [keyframes, vanishTiming]] = animate.mock
      .calls as [
      [Keyframe[], KeyframeAnimationOptions],
      [Keyframe[], KeyframeAnimationOptions],
    ];
    expect(keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect(vanishTiming).toEqual(changeTiming);
  });
});
