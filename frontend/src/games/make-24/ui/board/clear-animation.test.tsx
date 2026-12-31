import { cleanup, render } from "@testing-library/react";
import { animateFormulaClear } from "@/games/make-24/ui/board/clear-animation";
import { CLEAR_CHANGE_MS, CLEAR_LEAD_MS } from "@/games/play-motion";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("animateFormulaClear", () => {
  const animate = vi.fn(
    (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({}),
  );
  let container: HTMLElement;

  beforeEach(() => {
    animate.mockClear();
    Element.prototype.animate = animate as unknown as Element["animate"];
    ({ container } = render(
      <>
        <div data-cleared-shift>
          <span data-supplied-close="" />
          <span data-formula-target="reached" />
        </div>
        <div data-clear="vanish" />
      </>,
    ));
  });

  test("式を寄せるのと、消す物を薄くするのと、薄かった字を濃くするのを、同時に始めて同時に終えること", () => {
    animateFormulaClear(container);
    const changes = animate.mock.calls.map(([[from], options]) => ({
      changed: Object.keys(from ?? {}),
      delay: options.delay,
      duration: options.duration,
    }));

    const timing = { delay: CLEAR_LEAD_MS, duration: CLEAR_CHANGE_MS };
    expect(changes).toEqual([
      { changed: ["opacity"], ...timing },
      { changed: ["translate"], ...timing },
      { changed: ["color"], ...timing },
      { changed: ["color"], ...timing },
    ]);
  });
});
