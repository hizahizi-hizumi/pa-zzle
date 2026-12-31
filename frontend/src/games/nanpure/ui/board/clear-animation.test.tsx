import { cleanup, render } from "@testing-library/react";
import {
  animateNanpureClear,
  clearedAwayProps,
} from "@/games/nanpure/ui/board/clear-animation";
import { CLEAR_CHANGE_MS, CLEAR_LEAD_MS } from "@/games/play-motion";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("animateNanpureClear", () => {
  const animate = vi.fn(
    (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({}),
  );
  let container: HTMLElement;

  beforeEach(() => {
    animate.mockClear();
    Element.prototype.animate = animate as unknown as Element["animate"];
    ({ container } = render(
      <>
        <div data-nanpure-cell="">
          <span data-nanpure-digit="clue" />
        </div>
        <div data-nanpure-cell="" data-selection-face="selected">
          <span data-nanpure-digit="entered" />
        </div>
        <div data-nanpure-cell="">
          <span data-nanpure-digit="entered" />
        </div>
        <div {...clearedAwayProps} />
      </>,
    ));
  });

  test("最初からある数字・選んだマスの面・消す物だけを、同時に変えること", () => {
    animateNanpureClear(container);
    const changes = animate.mock.calls.map(([[from], options]) => ({
      from,
      delay: options.delay,
      duration: options.duration,
    }));

    const timing = { delay: CLEAR_LEAD_MS, duration: CLEAR_CHANGE_MS };
    expect(changes).toEqual([
      {
        from: expect.objectContaining({ color: "var(--play-given)" }),
        ...timing,
      },
      {
        from: expect.objectContaining({
          backgroundColor: "var(--play-selected)",
        }),
        ...timing,
      },
      { from: { opacity: 1 }, ...timing },
    ]);
  });
});
