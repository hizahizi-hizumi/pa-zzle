import { render } from "@testing-library/react";

import type {
  FleetPuzzleBoard,
  FleetPuzzleMark,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";

const size = 6;

type ShipLayout = {
  /** 見えている端から、船が続くマス。 */
  cellIndices: readonly number[];
  given: "left" | "right" | "top";
  /** 続く先のマス。海にすると、1隻に決まる。 */
  nextCellIndex: number;
};

function layoutFromLeft(length: number): ShipLayout {
  return {
    cellIndices: Array.from({ length }, (_, distance) => distance),
    given: "left",
    nextCellIndex: length,
  };
}

function layoutFromRight(length: number): ShipLayout {
  return {
    cellIndices: Array.from({ length }, (_, distance) => size - 1 - distance),
    given: "right",
    nextCellIndex: size - 1 - length,
  };
}

function layoutFromTop(length: number): ShipLayout {
  return {
    cellIndices: Array.from({ length }, (_, distance) => distance * size),
    given: "top",
    nextCellIndex: length * size,
  };
}

/** 数字は、海を付けるまで船が決まらない大きさにしておく。 */
function createBoard({ cellIndices, given }: ShipLayout): FleetPuzzleBoard {
  return {
    size,
    fleet: [5, 4, 3, 2, 1],
    rowClues: Array.from({ length: size }, () => size),
    columnClues: Array.from({ length: size }, () => size),
    givens: Array.from({ length: size * size }, (_, cellIndex) =>
      cellIndex === cellIndices[0] ? given : null,
    ),
  };
}

function renderShip(
  layout: ShipLayout,
  {
    decided,
    decisionHidden = false,
  }: { decided: boolean; decisionHidden?: boolean },
) {
  const { cellIndices, nextCellIndex } = layout;
  const marks = Array.from(
    { length: size * size },
    (_, cellIndex): FleetPuzzleMark => {
      if (cellIndices.includes(cellIndex)) {
        return "ship";
      }
      return decided && cellIndex === nextCellIndex ? "water" : null;
    },
  );
  const { container } = render(
    <svg>
      <title>船</title>
      <FleetPuzzleShip
        view={createFleetPuzzleBoardView(createBoard(layout), marks)}
        cellIndices={cellIndices.toSorted((left, right) => left - right)}
        decisionHidden={decisionHidden}
      />
    </svg>,
  );
  return container;
}

function getFittings(container: HTMLElement): Element | null {
  return container.querySelector('[data-ship-part="fittings"]');
}

describe("FleetPuzzleShip", () => {
  test.each([
    ["左端", layoutFromLeft],
    ["右端", layoutFromRight],
  ])(
    "まだ決まらない船では、最初から見えている%sを、続いた長さによらず同じ絵で描くこと",
    (_, createLayout) => {
      const ends = [1, 2, 3, 4].map(function readEnd(length) {
        const layout = createLayout(length);
        return renderShip(layout, { decided: false }).querySelector(
          `[data-ship-cell="${layout.cellIndices[0]}"]`,
        )?.innerHTML;
      });

      expect(ends[0]).toContain('data-ship-part="turret"');
      expect(new Set(ends).size).toBe(1);
    },
  );

  test("まだ決まらない船には、艦の種類が分かる物を載せないこと", () => {
    const fittings = [1, 2, 3, 4].map((length) =>
      getFittings(renderShip(layoutFromLeft(length), { decided: false })),
    );

    expect(fittings).toEqual([null, null, null, null]);
  });

  test("決まった船には、長さごとに違う物を載せること", () => {
    const fittings = [2, 3, 4, 5].map(
      (length) =>
        getFittings(renderShip(layoutFromLeft(length), { decided: true }))
          ?.innerHTML,
    );

    expect(fittings).not.toContain(undefined);
    expect(new Set(fittings).size).toBe(4);
  });

  test("決まった縦の船には、同じ長さの横の船と同じ物を、舳先が上になる向きで載せること", () => {
    const horizontal = getFittings(
      renderShip(layoutFromLeft(3), { decided: true }),
    );
    const vertical = getFittings(
      renderShip(layoutFromTop(3), { decided: true }),
    );

    expect(vertical?.innerHTML).toBe(horizontal?.innerHTML);
    expect(vertical?.parentElement?.getAttribute("transform")).toBe(
      "translate(0.5 0.5) rotate(90)",
    );
  });

  test("決まる前の姿を求めると、決まった船にも艦の種類が分かる物を載せないこと", () => {
    const fittings = getFittings(
      renderShip(layoutFromLeft(3), { decided: true, decisionHidden: true }),
    );

    expect(fittings).toBeNull();
  });
});
