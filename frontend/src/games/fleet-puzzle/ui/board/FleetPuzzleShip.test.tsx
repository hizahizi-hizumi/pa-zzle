import { render } from "@testing-library/react";

import type {
  FleetPuzzleBoard,
  FleetPuzzleGiven,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";

const size = 6;

type ShipLayout = {
  cellIndices: readonly number[];
  givens?: Readonly<Record<number, FleetPuzzleGiven>>;
};

function layoutFromLeft(length: number): ShipLayout {
  return {
    cellIndices: Array.from({ length }, (_, distance) => distance),
  };
}

function layoutFromTop(length: number): ShipLayout {
  return {
    cellIndices: Array.from({ length }, (_, distance) => distance * size),
  };
}

function renderShip({ cellIndices, givens = {} }: ShipLayout) {
  const board: FleetPuzzleBoard = {
    size,
    fleet: [5, 4, 3, 2, 1],
    rowClues: Array.from({ length: size }, () => size),
    columnClues: Array.from({ length: size }, () => size),
    givens: Array.from(
      { length: size * size },
      (_, cellIndex) => givens[cellIndex] ?? null,
    ),
  };
  const marks = board.givens.map((_, cellIndex) =>
    cellIndices.includes(cellIndex) ? "ship" : null,
  );
  const { container } = render(
    <svg>
      <title>船</title>
      <FleetPuzzleShip
        view={createFleetPuzzleBoardView(board, marks)}
        cellIndices={cellIndices}
      />
    </svg>,
  );
  return container;
}

function getFittings(container: HTMLElement): Element | null {
  return container.querySelector('[data-ship-part="fittings"]');
}

describe("FleetPuzzleShip", () => {
  test("まわりが空白の船に、長さごとに違う物を載せること", () => {
    const fittings = [1, 2, 3, 4, 5].map(
      (length) => getFittings(renderShip(layoutFromLeft(length)))?.innerHTML,
    );

    expect(fittings).not.toContain(undefined);
    expect(new Set(fittings).size).toBe(5);
  });

  test("決まりより長く置いた船にも、いちばん長い艦と同じ物を載せること", () => {
    const longest = getFittings(renderShip(layoutFromLeft(5)));
    const overlong = getFittings(renderShip(layoutFromLeft(6)));

    expect(overlong?.innerHTML).toBe(longest?.innerHTML);
  });

  test("縦の船には、同じ長さの横の船と同じ物を、舳先が上になる向きで載せること", () => {
    const horizontal = getFittings(renderShip(layoutFromLeft(3)));
    const vertical = getFittings(renderShip(layoutFromTop(3)));

    expect(vertical?.innerHTML).toBe(horizontal?.innerHTML);
    expect(vertical?.parentElement?.getAttribute("transform")).toBe(
      "translate(0.5 0.5) rotate(90)",
    );
  });

  test("見えている端につながった船を、自分で置いただけの船と同じ絵で描くこと", () => {
    const placed = renderShip(layoutFromLeft(3));
    const extended = renderShip({
      ...layoutFromLeft(3),
      givens: { 0: "left" },
    });

    expect(extended.innerHTML).toBe(placed.innerHTML);
  });

  const unknownKindCases: readonly [string, ShipLayout][] = [
    ["見えている左端だけの船", { cellIndices: [0], givens: { 0: "left" } }],
    [
      "見えている途中のマスで終わる船",
      { cellIndices: [0, 1, 2], givens: { 2: "middle" } },
    ],
    ["曲がった船", { cellIndices: [0, 1, size + 1] }],
  ];

  test.each(unknownKindCases)(
    "%s には、艦の種類が分かる物を載せないこと",
    (_, layout) => {
      const fittings = getFittings(renderShip(layout));

      expect(fittings).toBeNull();
    },
  );
});
