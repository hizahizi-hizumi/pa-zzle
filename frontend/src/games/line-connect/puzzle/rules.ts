import {
  areLineConnectCellsAdjacent,
  countLineConnectCells,
  findLineConnectTerminalLine,
  type LineConnectBoard,
  listLineConnectCells,
} from "@/games/line-connect/puzzle/board";
import {
  findLineConnectRoute,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

function isValidRoute(
  board: LineConnectBoard,
  line: number,
  route: readonly number[],
): boolean {
  const [start, goal] = board.pairs[line]!;
  return (
    route[0] === start &&
    route.at(-1) === goal &&
    route.every(function followsRules(cell, index) {
      const previous = route[index - 1];
      const terminalLine = findLineConnectTerminalLine(board, cell);
      return (
        (previous === undefined ||
          areLineConnectCellsAdjacent(board, previous, cell)) &&
        (terminalLine === null || terminalLine === line)
      );
    })
  );
}

function listRoutes(
  board: LineConnectBoard,
  lines: LineConnectLines,
): readonly (readonly number[])[] | null {
  const routes = lines.flatMap((_, line) => {
    const route = findLineConnectRoute(board, lines, line);
    return route === null ? [] : [route];
  });
  return routes.length === board.pairs.length ? routes : null;
}

/**
 * 線を引いた入力処理を信頼せず、決まりだけで確かめる。
 * 決まりを全部満たしたかで決めるので、答えの線との一致は見ない。
 */
export function isLineConnectSolved(
  board: LineConnectBoard,
  lines: LineConnectLines,
): boolean {
  const routes = listRoutes(board, lines);
  if (routes === null) {
    return false;
  }
  const cells = routes.flat();
  return (
    cells.length === countLineConnectCells(board) &&
    new Set(cells).size === cells.length &&
    routes.every((route, line) => isValidRoute(board, line, route))
  );
}

/** 全部の組をつないだのに、どの線も通っていないマス。つないでいない組があるうちは空を返す。 */
export function listLineConnectLeftoverCells(
  board: LineConnectBoard,
  lines: LineConnectLines,
): number[] {
  const routes = listRoutes(board, lines);
  if (routes === null) {
    return [];
  }
  const covered = new Set(routes.flat());
  return listLineConnectCells(board).filter((cell) => !covered.has(cell));
}
