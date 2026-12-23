import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import { CELL_LENGTH } from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

type Segment = readonly [
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
];

const HALF = CELL_LENGTH / 2;
const TILE_WIDTH = CELL_LENGTH / 4;

/** 上の辺を底辺、マスの中心を頂点にした三角形の中の瓦の筋。`along` は隣の塀へ続く屋根、`toward` は軒へ下りる屋根。 */
const upperSlopes = {
  along: [HALF - TILE_WIDTH / 2, HALF - TILE_WIDTH * 1.5].map(
    (depth): Segment => [
      HALF - depth,
      HALF - depth,
      HALF + depth,
      HALF - depth,
    ],
  ),
  toward: [0.5, 1.5, 2.5, 3.5].map((count): Segment => {
    const x = count * TILE_WIDTH;
    return [x, 0, x, Math.min(x, CELL_LENGTH - x)];
  }),
} as const;

const sides = [
  { row: -1, column: 0, turns: 0 },
  { row: 0, column: 1, turns: 1 },
  { row: 1, column: 0, turns: 2 },
  { row: 0, column: -1, turns: 3 },
] as const;

function turn([x, y]: readonly [number, number], turns: number) {
  return Array.from({ length: turns }).reduce<readonly [number, number]>(
    ([fromX, fromY]) => [CELL_LENGTH - fromY, fromX],
    [x, y],
  );
}

/**
 * 塀の屋根の、瓦の筋と棟。
 *
 * 棟は塀の中央を通り、屋根は棟から両側の軒へ下りる。マスを中心から4つの三角形に分け、塀が続く側と軒の側で筋の向きを替えると、
 * まっすぐな塀・角・端のどれでも、棟と軒をつなぐ向きに筋がそろう。
 */
export function createRoofPaths(
  width: number,
  height: number,
  isWall: (cellIndex: number) => boolean,
): { tilePath: string; ridgePath: string } {
  const tiles: string[] = [];
  const ridges: string[] = [];
  for (let cellIndex = 0; cellIndex < width * height; cellIndex += 1) {
    if (!isWall(cellIndex)) {
      continue;
    }
    const { row, column } = getNurikabeCellPosition(width, cellIndex);
    const left = column * CELL_LENGTH;
    const top = row * CELL_LENGTH;
    const center = `M${left + HALF} ${top + HALF}`;
    ridges.push(`${center}h0`);
    const continuations = sides.map((side) => {
      const neighborRow = row + side.row;
      const neighborColumn = column + side.column;
      return (
        neighborRow >= 0 &&
        neighborRow < height &&
        neighborColumn >= 0 &&
        neighborColumn < width &&
        isWall(neighborRow * width + neighborColumn)
      );
    });
    for (const [index, side] of sides.entries()) {
      const continues = continuations[index] ?? false;
      for (const [fromX, fromY, toX, toY] of upperSlopes[
        continues ? "along" : "toward"
      ]) {
        const [x1, y1] = turn([fromX, fromY], side.turns);
        const [x2, y2] = turn([toX, toY], side.turns);
        tiles.push(`M${left + x1} ${top + y1}L${left + x2} ${top + y2}`);
      }
      // 続く側どうし、軒の側どうしが並ぶ角では屋根の向きが変わるので、折れ目に隅棟を通す。
      if (continues === (continuations[(index + 1) % sides.length] ?? false)) {
        const [cornerX, cornerY] = turn([CELL_LENGTH, 0], side.turns);
        tiles.push(`${center}L${left + cornerX} ${top + cornerY}`);
      }
      if (continues) {
        ridges.push(`${center}l${side.column * HALF} ${side.row * HALF}`);
      }
    }
  }
  return { tilePath: tiles.join(""), ridgePath: ridges.join("") };
}
