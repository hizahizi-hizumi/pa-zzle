import { cleanup, render, screen } from "@testing-library/react";

import { _private } from "@/games/water-sort/ui/board/pour/use-pour-animations";

const { measureHeadingContentBottom } = _private;

describe("measureHeadingContentBottom", () => {
  const bottoms: Record<string, number> = { HEADER: 100, H1: 76, BUTTON: 74 };

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function getRect(this: HTMLElement) {
        return DOMRect.fromRect({ height: bottoms[this.tagName] ?? 0 });
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  const heading = (
    <header>
      <button type="button">戻る</button>
      <h1>ウォーターソート</h1>
    </header>
  );

  test.each([
    ["見出しをじかに置いた画面", heading],
    ["見出しを包みに入れた画面", <div key="wrapped">{heading}</div>],
  ])(
    "%s で、見出しの余白を除いた、文字とボタンの下端を返すこと",
    (_, shownHeading) => {
      render(
        <div>
          {shownHeading}
          <main>
            <span>試験管</span>
          </main>
        </div>,
      );

      const bottom = measureHeadingContentBottom(screen.getByText("試験管"));

      expect(bottom).toBe(76);
    },
  );
});
