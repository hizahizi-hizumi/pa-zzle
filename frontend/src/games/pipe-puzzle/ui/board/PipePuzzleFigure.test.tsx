import { cleanup, render } from "@testing-library/react";

import type { PipePuzzleOperationKind } from "@/games/pipe-puzzle/play/operation";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { PipePuzzleFigure } from "@/games/pipe-puzzle/ui/board/PipePuzzleFigure";

const { board, turns } = parsePipePuzzleGrid(["┘─╴", "╵└╴"]);
const locks = turns.map((_, cellIndex) => cellIndex === 2);

function renderFigure({
  turns: shownTurns = turns,
  operation = null,
}: {
  turns?: readonly number[];
  operation?: { id: number; kind: PipePuzzleOperationKind } | null;
}) {
  return (
    <PipePuzzleFigure
      board={board}
      boardState={{ turns: shownTurns, locks }}
      wateredCells={turns.map(() => false)}
      operation={operation && { ...operation, cellIndex: 2 }}
    />
  );
}

function getAngle(cellIndex: number): string | undefined {
  return document.querySelector<SVGGElement>(`[data-pipe="${cellIndex}"] > g`)
    ?.style.rotate;
}

afterEach(cleanup);

describe("PipePuzzleFigure", () => {
  test("固定したパイプにだけ、留め具を描くこと", () => {
    render(renderFigure({}));

    const lockedCells = Array.from(
      document.querySelectorAll("[data-lock]"),
      (lock) => lock.getAttribute("data-lock"),
    );

    expect(lockedCells).toEqual(["2"]);
  });

  test("向きの数が最後から始めに戻っても、左へ回さずに右へ90度進めること", () => {
    const { rerender } = render(renderFigure({}));
    const before = getAngle(0);
    rerender(renderFigure({ turns: [0, ...turns.slice(1)] }));

    const after = getAngle(0);

    expect([before, after]).toEqual(["270deg", "360deg"]);
  });

  describe("固定したパイプを押した場合", () => {
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

    function listAnimatedParts(): string[] {
      return animate.mock.contexts.map((element) =>
        (element as Element).hasAttribute("data-lock") ? "留め具" : "パイプ",
      );
    }

    beforeEach(() => {
      animate = vi.fn<Element["animate"]>(
        () => ({ cancel: vi.fn() }) as unknown as Animation,
      );
      Element.prototype.animate = animate;
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
      vi.unstubAllGlobals();
    });

    test("読み込み直した直後に復元した操作では、何も動かさないこと", () => {
      render(renderFigure({ operation: { id: 1, kind: "blocked" } }));

      const parts = listAnimatedParts();

      expect(parts).toEqual([]);
    });

    test.each([
      ["動かす", false, ["パイプ", "留め具"]],
      ["動きを減らす", true, ["留め具"]],
    ] as const)(
      "%s設定で、固定してあることを返すこと",
      (_, reduced, expected) => {
        vi.stubGlobal(
          "matchMedia",
          vi.fn(() => ({ matches: reduced }) as MediaQueryList),
        );
        const { rerender } = render(renderFigure({}));
        rerender(renderFigure({ operation: { id: 2, kind: "blocked" } }));

        const parts = listAnimatedParts();

        expect(parts).toEqual(expected);
      },
    );
  });
});
