import { cleanup, render } from "@testing-library/react";
import { KotobaAteFlap } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteWordRow/KotobaAteFlap";

const neverFinishing = {
  finished: new Promise(() => {}),
  cancel: vi.fn(),
};

describe("KotobaAteFlap", () => {
  let container: HTMLElement;
  let rerender: ReturnType<typeof render>["rerender"];

  beforeEach(() => {
    Element.prototype.animate = vi.fn(
      () => neverFinishing as unknown as Animation,
    );
    ({ container, rerender } = render(
      <KotobaAteFlap kana="" pendingRomaji="n" tone="next" label="4文字目" />,
    ));
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  test("最後の文字を入れるのと同時に色が付くと、入れた文字の面からめくること", () => {
    rerender(<KotobaAteFlap kana="ん" mark="absent" label="4文字目" />);

    const faces = container.textContent;

    expect(faces).toBe("んんんん");
  });
});
