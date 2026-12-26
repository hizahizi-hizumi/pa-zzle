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

const alongDepths = [HALF - TILE_WIDTH / 2, HALF - TILE_WIDTH * 1.5] as const;

/** 上の辺を底辺、マスの中心を頂点にした三角形の中の瓦の筋。`alongLeft`・`alongRight` は隣の塀へ続く屋根の左右の半分、`toward` は軒へ下りる屋根。 */
const upperSlopes = {
  alongLeft: alongDepths.map(
    (depth): Segment => [HALF - depth, HALF - depth, HALF, HALF - depth],
  ),
  alongRight: alongDepths.map(
    (depth): Segment => [HALF, HALF - depth, HALF + depth, HALF - depth],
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
 * まっすぐな塀・角・枝分かれのどれでも、棟と軒をつなぐ向きに筋がそろう。角の内側は軒が無いので、筋を置かない。塀の端は、続く側から
 * まっすぐ延ばした屋根にする。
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
    const isEnd = continuations.filter(Boolean).length === 1;
    const roofContinuations = continuations.map(
      (continues, index) =>
        continues ||
        (isEnd && (continuations[(index + 2) % sides.length] ?? false)),
    );
    for (const [index, side] of sides.entries()) {
      const hasEavesOnLeft = !roofContinuations.at(index - 1);
      const hasEavesOnRight = !roofContinuations[(index + 1) % sides.length];
      const slopes = roofContinuations[index]
        ? [
            ...(hasEavesOnLeft ? upperSlopes.alongLeft : []),
            ...(hasEavesOnRight ? upperSlopes.alongRight : []),
          ]
        : upperSlopes.toward;
      for (const [fromX, fromY, toX, toY] of slopes) {
        const [x1, y1] = turn([fromX, fromY], side.turns);
        const [x2, y2] = turn([toX, toY], side.turns);
        tiles.push(`M${left + x1} ${top + y1}L${left + x2} ${top + y2}`);
      }
      if (continuations[index]) {
        ridges.push(`${center}l${side.column * HALF} ${side.row * HALF}`);
      }
    }
  }
  return { tilePath: tiles.join(""), ridgePath: ridges.join("") };
}
