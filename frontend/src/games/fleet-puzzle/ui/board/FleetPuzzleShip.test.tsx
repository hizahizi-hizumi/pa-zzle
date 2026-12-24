import { render } from "@testing-library/react";

import type {
  FleetPuzzleBoard,
  FleetPuzzleGiven,
  FleetPuzzleMark,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";

const size = 6;

/** 1行目の左端が最初から見えている。数字は、海を付けるまで船が決まらない大きさにしておく。 */
const board: FleetPuzzleBoard = {
  size,
  fleet: [5, 4, 3, 2, 1],
  rowClues: Array.from({ length: size }, () => size),
  columnClues: Array.from({ length: size }, () => size),
  givens: Array.from({ length: size * size }, (_, cellIndex) =>
    cellIndex === 0 ? ("left" satisfies FleetPuzzleGiven) : null,
  ),
};

/** 左端から `length` マスを船にした盤面。`decided` なら、その右を海にして1隻に決める。 */
function renderShip(length: number, decided: boolean, decisionHidden = false) {
  const marks = Array.from(
    { length: size * size },
    (_, cellIndex): FleetPuzzleMark => {
      if (cellIndex < length) {
        return "ship";
      }
      return decided && cellIndex === length ? "water" : null;
    },
  );
  const { container } = render(
    <svg>
      <title>船</title>
      <FleetPuzzleShip
        view={createFleetPuzzleBoardView(board, marks)}
        cellIndices={Array.from({ length }, (_, cellIndex) => cellIndex)}
        decisionHidden={decisionHidden}
      />
    </svg>,
  );
  return container;
}

function getFittings(container: HTMLElement): string | undefined {
  return container.querySelector('[data-ship-part="fittings"]')?.innerHTML;
}

describe("FleetPuzzleShip", () => {
  test("まだ決まらない船では、最初から見えている端を、続いた長さによらず同じ絵で描くこと", () => {
    const ends = [1, 2, 3, 4].map(
      (length) =>
        renderShip(length, false).querySelector('[data-ship-cell="0"]')
          ?.innerHTML,
    );

    expect(ends[0]).toContain('data-ship-part="turret"');
    expect(new Set(ends).size).toBe(1);
  });

  test("まだ決まらない船には、艦の種類が分かる物を載せないこと", () => {
    const fittings = [1, 2, 3, 4].map((length) =>
      getFittings(renderShip(length, false)),
    );

    expect(fittings).toEqual([undefined, undefined, undefined, undefined]);
  });

  test("決まった船には、長さごとに違う物を載せること", () => {
    const fittings = [2, 3, 4, 5].map((length) =>
      getFittings(renderShip(length, true)),
    );

    expect(fittings).not.toContain(undefined);
    expect(new Set(fittings).size).toBe(4);
  });

  test("決まる前の姿を求めると、決まった船にも艦の種類が分かる物を載せないこと", () => {
    const fittings = getFittings(renderShip(3, true, true));

    expect(fittings).toBeUndefined();
  });
});
