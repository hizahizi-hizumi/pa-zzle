import {
  getNumberSnakeCellDistance,
  getNumberSnakeLastNumber,
  listNumberSnakeCellsByNumber,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";

/** `number` とその次の数字の組。両方が盤面にそろうまでは `incomplete`。 */
export type NumberSnakeLink = { number: number } & (
  | { state: "incomplete" }
  | {
      state: "connected" | "separated";
      cellIndices: readonly [cellIndex: number, nextCellIndex: number];
    }
);

export function listNumberSnakeLinks(
  size: number,
  numbers: NumberSnakeNumbers,
): NumberSnakeLink[] {
  const cellsByNumber = listNumberSnakeCellsByNumber(numbers);
  return Array.from(
    { length: getNumberSnakeLastNumber({ size }) - 1 },
    (_, index): NumberSnakeLink => {
      const number = index + 1;
      const cellIndex = cellsByNumber.get(number);
      const nextCellIndex = cellsByNumber.get(number + 1);
      if (cellIndex === undefined || nextCellIndex === undefined) {
        return { number, state: "incomplete" };
      }
      const adjacent =
        getNumberSnakeCellDistance(size, cellIndex, nextCellIndex) === 1;
      return {
        number,
        state: adjacent ? "connected" : "separated",
        cellIndices: [cellIndex, nextCellIndex],
      };
    },
  );
}

export function listNumberSnakeSeparatedCells(
  links: readonly NumberSnakeLink[],
): ReadonlySet<number> {
  return new Set(
    links.flatMap((link) =>
      link.state === "separated" ? link.cellIndices : [],
    ),
  );
}

// 1から最後までの組が全部つながっていれば、どの数字も1つずつ盤面にあるので、マスも全部埋まっている。
export function isNumberSnakeSolved(
  size: number,
  numbers: NumberSnakeNumbers,
): boolean {
  return listNumberSnakeLinks(size, numbers).every(
    ({ state }) => state === "connected",
  );
}

/** 盤面が変わって新しくつながった組の数。 */
export function countNewNumberSnakeConnections(
  size: number,
  before: NumberSnakeNumbers,
  after: NumberSnakeNumbers,
): number {
  const linksBefore = listNumberSnakeLinks(size, before);
  return listNumberSnakeLinks(size, after).filter(
    ({ state }, index) =>
      state === "connected" && linksBefore[index]?.state !== "connected",
  ).length;
}
