import { cleanup, render } from "@testing-library/react";
import { CLEAR_CHANGE_MS, CLEAR_LEAD_MS } from "@/games/play-motion";
import { animateTakuzuClear } from "@/games/takuzu/ui/board/clear-animation";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("animateTakuzuClear", () => {
  const animate = vi.fn(
    (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({}),
  );
  let container: HTMLElement;

  beforeEach(() => {
    animate.mockClear();
    Element.prototype.animate = animate as unknown as Element["animate"];
    ({ container } = render(
      <>
        <span data-takuzu-tile="given" />
        <span data-takuzu-tile="placed" />
        <div data-clear="vanish" />
      </>,
    ));
  });

  test("最初からある数字の色と、消す物の濃さを、同時に変えること", () => {
    animateTakuzuClear(container);
    const changes = animate.mock.calls.map(
      ([keyframes, { delay, duration }]) => ({
        properties: Object.keys(keyframes[0] ?? {}),
        delay,
        duration,
      }),
    );

    const timing = { delay: CLEAR_LEAD_MS, duration: CLEAR_CHANGE_MS };
    expect(changes).toEqual([
      { properties: ["color"], ...timing },
      { properties: ["opacity"], ...timing },
    ]);
  });
});
