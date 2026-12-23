import { useContext, useMemo, useState } from "react";

import {
  getNumberSnakeCellPosition,
  isNumberSnakeGivenCell,
  type NumberSnakeBoard,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  type TrialCell,
  type TrialStrand,
  type TrialWorld,
  TrialWorldContext,
} from "@/games/number-snake/ui/world-trial/trial-world";

type TrialFigureHostProps = {
  world: TrialWorld;
  board: NumberSnakeBoard;
  numbers: NumberSnakeNumbers;
  links: readonly NumberSnakeLink[];
  ringedCellIndices: ReadonlySet<number>;
  separatedCells: ReadonlySet<number>;
  /** なぞりを始めたマスから進めないわけになっている数字。 */
  blockingNumber: number | null;
};

type Drawn = {
  numbers: NumberSnakeNumbers;
  links: readonly NumberSnakeLink[];
  placedNow: ReadonlySet<number>;
  linkedNow: ReadonlySet<number>;
};

function listStrands(
  cells: ReadonlyMap<number, TrialCell>,
  links: readonly NumberSnakeLink[],
): TrialStrand[] {
  const strands: TrialStrand[] = [];
  for (let number = 1; number <= links.length + 1; number += 1) {
    if (!cells.has(number)) {
      continue;
    }
    const last = strands.at(-1);
    if (last?.to === number - 1 && links[number - 2]?.state === "connected") {
      last.to = number;
    } else {
      strands.push({ from: number, to: number });
    }
  }
  return strands;
}

export function TrialFigure({
  world,
  board,
  numbers,
  links,
  ringedCellIndices,
  separatedCells,
  blockingNumber,
}: TrialFigureHostProps) {
  const { size } = board;
  const { clearing } = useContext(TrialWorldContext);
  const [drawn, setDrawn] = useState<Drawn>({
    numbers,
    links,
    placedNow: new Set(),
    linkedNow: new Set(),
  });
  // 同じ盤面を描き直しても、いちばん新しい操作の動きをやり直さない。
  if (drawn.numbers !== numbers) {
    setDrawn({
      numbers,
      links,
      placedNow: new Set(
        numbers.filter(
          (number, cellIndex) =>
            number !== null && number !== drawn.numbers[cellIndex],
        ) as number[],
      ),
      linkedNow: new Set(
        links
          .filter(
            ({ state }, index) =>
              state === "connected" &&
              drawn.links[index]?.state !== "connected",
          )
          .map(({ number }) => number),
      ),
    });
  }

  const { cells, emptyCells, strands, strandLengthByNumber } = useMemo(() => {
    const cells = new Map<number, TrialCell>();
    const emptyCells: Pick<TrialCell, "row" | "column" | "x" | "y">[] = [];
    numbers.forEach((number, cellIndex) => {
      const { row, column } = getNumberSnakeCellPosition(size, cellIndex);
      const place = { row, column, x: column * 100 + 50, y: row * 100 + 50 };
      if (number === null) {
        emptyCells.push(place);
        return;
      }
      cells.set(number, {
        ...place,
        number,
        given: isNumberSnakeGivenCell(board, cellIndex),
        separated: separatedCells.has(cellIndex),
        ringed: ringedCellIndices.has(cellIndex),
      });
    });
    const strands = listStrands(cells, links);
    const strandLengthByNumber = new Map(
      strands.flatMap(({ from, to }) =>
        Array.from({ length: to - from + 1 }, (_, index) => [
          from + index,
          to - from + 1,
        ]),
      ) as [number, number][],
    );
    return { cells, emptyCells, strands, strandLengthByNumber };
  }, [board, links, numbers, ringedCellIndices, separatedCells, size]);

  const blocking =
    blockingNumber === null ? undefined : cells.get(blockingNumber);

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size * 100} ${size * 100}`}
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <world.Figure
        size={size}
        cells={cells}
        emptyCells={emptyCells}
        links={links}
        strands={strands}
        strandLengthByNumber={strandLengthByNumber}
        placedNow={drawn.placedNow}
        linkedNow={drawn.linkedNow}
        completed={links.every(({ state }) => state === "connected")}
        clearing={clearing}
      />
      {blocking && (
        <g key={blocking.number} fill="none">
          <style>
            {
              "@keyframes trial-blocking{0%,40%,80%{opacity:1}20%,60%,100%{opacity:0}}.trial-blocking{animation:trial-blocking .75s linear both}@media (prefers-reduced-motion:reduce){.trial-blocking{animation:none}}"
            }
          </style>
          <g className="trial-blocking">
            <circle
              cx={blocking.x}
              cy={blocking.y}
              r={47}
              stroke="#111"
              strokeWidth={11}
            />
            <circle
              cx={blocking.x}
              cy={blocking.y}
              r={47}
              stroke="#fff"
              strokeWidth={6}
            />
          </g>
        </g>
      )}
    </svg>
  );
}
