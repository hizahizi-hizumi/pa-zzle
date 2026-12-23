import { cleanup, render } from "@testing-library/react";

import { TentsGround } from "@/games/tents/ui/TentsGround";

type FakeAnimation = { cancel: () => void; onfinish: (() => void) | null };

/** 地の上に残っている昼の野原。 */
function countDaylight(container: HTMLElement): number {
  return container.firstElementChild?.childElementCount ?? 0;
}

describe("TentsGround", () => {
  let animation: FakeAnimation;

  beforeEach(() => {
    animation = { cancel: vi.fn(), onfinish: null };
    Element.prototype.animate = vi.fn(
      () => animation,
    ) as unknown as Element["animate"];
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  test("日が暮れ始めても、暮れの縁が降りるまで昼の野原を残すこと", () => {
    const { container } = render(<TentsGround dusk duskSkipped={false} />);

    expect(countDaylight(container)).toBe(1);
  });

  test("演出を飛ばすと、昼の野原をすぐ無くすこと", () => {
    const { container, rerender } = render(
      <TentsGround dusk duskSkipped={false} />,
    );

    rerender(<TentsGround dusk duskSkipped />);

    expect(countDaylight(container)).toBe(0);
  });

  test("動きを減らす設定では、昼の野原を残さずに暮れた姿を見せること", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true })),
    );

    const { container } = render(<TentsGround dusk duskSkipped={false} />);

    expect(countDaylight(container)).toBe(0);
  });
});
