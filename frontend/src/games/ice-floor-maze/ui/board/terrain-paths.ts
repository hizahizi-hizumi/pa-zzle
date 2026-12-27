import {
  getIceFloorMazeCellPosition,
  type IceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";

function isIceFloorMazeDrawnCell(
  board: IceFloorMazeBoard,
  x: number,
  y: number,
): boolean {
  return (
    x >= 0 &&
    y >= 0 &&
    x < board.width &&
    y < board.height &&
    board.cells[y * board.width + x] !== "outside"
  );
}

function formatRect(
  x: number,
  y: number,
  width: number,
  height: number,
): string {
  return `M${x} ${y}h${width}v${height}h${-width}Z`;
}

export function createIceFloorMazeCellPath(
  board: IceFloorMazeBoard,
  isIncluded: (cellIndex: number) => boolean,
): string {
  return board.cells
    .flatMap((_, cellIndex) => {
      if (!isIncluded(cellIndex)) {
        return [];
      }
      const { x, y } = getIceFloorMazeCellPosition(board, cellIndex);
      return [formatRect(x, y, 1, 1)];
    })
    .join("");
}

/**
 * 盤面の外のマスを、外接の長方形の縁から上下左右にたどって届かないものを選ぶ。
 * 縁から届く盤面の外は盤面の形の切り欠きなので、含めない。
 */
export function listIceFloorMazeEnclosedOutsideCells(
  board: IceFloorMazeBoard,
): ReadonlySet<number> {
  const { width, height, cells } = board;
  function isOutside(x: number, y: number): boolean {
    return cells[y * width + x] === "outside";
  }
  const open = new Set<number>();
  const pending: [number, number][] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const onEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      if (onEdge && isOutside(x, y)) {
        open.add(y * width + x);
        pending.push([x, y]);
      }
    }
  }
  while (pending.length > 0) {
    const [x, y] = pending.pop()!;
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ] as const) {
      const index = ny * width + nx;
      if (
        nx >= 0 &&
        ny >= 0 &&
        nx < width &&
        ny < height &&
        isOutside(nx, ny) &&
        !open.has(index)
      ) {
        open.add(index);
        pending.push([nx, ny]);
      }
    }
  }

  return new Set(
    cells.flatMap((cell, cellIndex) =>
      cell === "outside" && !open.has(cellIndex) ? [cellIndex] : [],
    ),
  );
}

/**
 * 盤面の外周と、欠けたマスとの境目に沿う壁。マスを狭めないよう、盤面の外側に置く。
 * 盤面に囲まれた盤面の外（`enclosed`）は岩場なので、周りに壁を置かない。
 */
export function createIceFloorMazeWallPath(
  board: IceFloorMazeBoard,
  enclosed: ReadonlySet<number>,
  thickness: number,
): string {
  const { width, height } = board;
  function isGround(x: number, y: number): boolean {
    return (
      isIceFloorMazeDrawnCell(board, x, y) ||
      (x >= 0 &&
        y >= 0 &&
        x < width &&
        y < height &&
        enclosed.has(y * width + x))
    );
  }
  const far = 1 - thickness;
  const parts: string[] = [];
  for (let y = -1; y <= height; y += 1) {
    for (let x = -1; x <= width; x += 1) {
      if (isGround(x, y)) {
        continue;
      }
      for (const side of [-1, 1] as const) {
        const near = side === -1 ? 0 : far;
        if (isGround(x + side, y)) {
          parts.push(formatRect(x + near, y, thickness, 1));
        }
        if (isGround(x, y + side)) {
          parts.push(formatRect(x, y + near, 1, thickness));
        }
        for (const vertical of [-1, 1] as const) {
          // 角の外側は、縦と横のどちらの壁も届かない。
          if (
            isGround(x + side, y + vertical) &&
            !isGround(x + side, y) &&
            !isGround(x, y + vertical)
          ) {
            parts.push(
              formatRect(
                x + near,
                y + (vertical === -1 ? 0 : far),
                thickness,
                thickness,
              ),
            );
          }
        }
      }
    }
  }
  return parts.join("");
}

export function createIceFloorMazeJointPath(board: IceFloorMazeBoard): string {
  return board.cells
    .flatMap((cell, cellIndex) => {
      if (cell === "outside") {
        return [];
      }
      const { x, y } = getIceFloorMazeCellPosition(board, cellIndex);
      return [
        isIceFloorMazeDrawnCell(board, x + 1, y) ? `M${x + 1} ${y}v1` : "",
        isIceFloorMazeDrawnCell(board, x, y + 1) ? `M${x} ${y + 1}h1` : "",
      ];
    })
    .join("");
}
