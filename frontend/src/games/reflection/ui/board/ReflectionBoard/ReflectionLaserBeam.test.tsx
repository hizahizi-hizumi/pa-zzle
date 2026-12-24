import { cleanup, render } from "@testing-library/react";

import { parseReflectionBoard } from "@/games/reflection/puzzle/board";
import { traceReflectionLaser } from "@/games/reflection/puzzle/laser";
import { ReflectionLaserBeam } from "@/games/reflection/ui/board/ReflectionBoard/ReflectionLaserBeam";

const entry = { side: "left", index: 1 } as const;

function renderBeam(row: string): HTMLElement {
  const board = parseReflectionBoard(["...", row, "..."]);
  const { container } = render(
    <svg aria-label="光路">
      <ReflectionLaserBeam
        size={board.size}
        entry={entry}
        trace={traceReflectionLaser(board, entry)}
      />
    </svg>,
  );
  return container;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ReflectionLaserBeam", () => {
  describe.each([
    { name: "通常の設定の場合", reduced: false, expected: true },
    { name: "動きを減らす設定の場合", reduced: true, expected: false },
  ])("$name", ({ reduced, expected }) => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));

    beforeEach(() => {
      animate.mockClear();
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: reduced }) as MediaQueryList),
      );
      // jsdom の SVG 要素には animate が無いので、動かせる環境として足す。
      Object.assign(Element.prototype, { animate });
      renderBeam("./.");
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test(`光路を${expected ? "伸ばして" : "伸ばさずに"}見せること`, () => {
      const animated = animate.mock.calls.length > 0;

      expect(animated).toBe(expected);
    });
  });

  test.each([
    { name: "素通りした光では輪を広げないこと", row: "...", expected: 0 },
    { name: "はね返った光では輪を1つ広げること", row: "..|", expected: 1 },
    { name: "吸い込まれた光では輪を1つ広げること", row: ".@.", expected: 1 },
  ])("$name", ({ row, expected }) => {
    const sparks = renderBeam(row).querySelectorAll("[data-light-spark]");

    expect(sparks).toHaveLength(expected);
  });
});
