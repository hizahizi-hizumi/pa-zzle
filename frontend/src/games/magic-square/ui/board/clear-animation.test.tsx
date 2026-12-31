import { cleanup, render } from "@testing-library/react";
import { animateMagicSquareClear } from "@/games/magic-square/ui/board/clear-animation";
import { CLEAR_CHANGE_MS, CLEAR_LEAD_MS } from "@/games/play-motion";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("animateMagicSquareClear", () => {
  const animate = vi.fn(
    (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({}),
  );
  let container: HTMLElement;

  beforeEach(() => {
    animate.mockClear();
    Element.prototype.animate = animate as unknown as Element["animate"];
    ({ container } = render(
      <>
        <span data-magic-square-digit="given" />
        <span data-magic-square-digit="own" />
        <div data-clear="vanish" />
      </>,
    ));
  });

  test("消す物の濃さと、最初からある数の色と太さを、同時に変えること", () => {
    animateMagicSquareClear(container);
    const changes = animate.mock.calls.map(
      ([keyframes, { delay, duration }]) => ({
        properties: Object.keys(keyframes[0] ?? {}),
        delay,
        duration,
      }),
    );

    const timing = { delay: CLEAR_LEAD_MS, duration: CLEAR_CHANGE_MS };
    expect(changes).toEqual([
      { properties: ["opacity"], ...timing },
      { properties: ["color", "fontWeight"], ...timing },
    ]);
  });
});
