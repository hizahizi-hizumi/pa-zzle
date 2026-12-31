import { cleanup, render } from "@testing-library/react";

import { parseReflectionBoard } from "@/games/reflection/puzzle/board";
import { traceReflectionLaser } from "@/games/reflection/puzzle/laser";
import { ReflectionLaserBeam } from "@/games/reflection/ui/board/ReflectionBoard/ReflectionLaserBeam";

const entry = { side: "left", index: 1 } as const;

const board = parseReflectionBoard(["...", "./.", "..."]);

function createBeam() {
  return (
    <svg aria-label="光路">
      <ReflectionLaserBeam
        size={board.size}
        entry={entry}
        trace={traceReflectionLaser(board, entry)}
        startProgress={0}
      />
    </svg>
  );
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
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      animate.mockClear();
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: reduced }) as MediaQueryList),
      );
      // jsdom の SVG 要素には animate が無いので、動かせる環境として足す。
      Object.assign(Element.prototype, { animate });
      ({ rerender } = render(createBeam()));
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test(`光路を${expected ? "伸ばして" : "伸ばさずに"}見せること`, () => {
      const animated = animate.mock.calls.length > 0;

      expect(animated).toBe(expected);
    });

    test("同じ光路を描き直しても、伸ばし直さないこと", () => {
      animate.mockClear();

      rerender(createBeam());

      expect(animate).not.toHaveBeenCalled();
    });
  });
});
