import {
  DIRECTION_COUNT,
  listOrientations,
  type OpeningMask,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  getPipePuzzleReadingGrid,
  NO_NEIGHBOR,
} from "@/games/pipe-puzzle/problem/generation/reading-grid";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import { pipeDirections } from "@/games/pipe-puzzle/puzzle/pipe";

const openingBits = {
  up: 1 << pipeDirections.indexOf("up"),
  right: 1 << pipeDirections.indexOf("right"),
  down: 1 << pipeDirections.indexOf("down"),
  left: 1 << pipeDirections.indexOf("left"),
} as const;

/** 切り口に出ている口ごとの、つながっているまとまりの番号。口が無ければ 0。 */
type Frontier = readonly number[];

function renumberGroups(frontier: Frontier): Frontier {
  const numbers = new Map([[0, 0]]);
  return frontier.map((group) => {
    if (!numbers.has(group)) {
      numbers.set(group, numbers.size);
    }
    return numbers.get(group)!;
  });
}

/** 1マスを `openings` の向きにした後の切り口。隣と食い違うか、輪か閉じたまとまりができるなら `null`。 */
function placePipe(
  frontier: Frontier,
  column: number,
  openings: OpeningMask,
  isLastCell: boolean,
): Frontier | null {
  const leftSlot = frontier.length - 1;
  const fromUp = frontier[column]!;
  const fromLeft = frontier[leftSlot]!;
  if (
    ((openings & openingBits.up) !== 0) !== (fromUp !== 0) ||
    ((openings & openingBits.left) !== 0) !== (fromLeft !== 0) ||
    (fromUp !== 0 && fromUp === fromLeft)
  ) {
    return null;
  }
  // まとまりの番号は切り口の長さまでしか無いので、新しいまとまりの番号と重ならない。
  const group = fromUp || fromLeft || frontier.length + 1;
  const next =
    fromUp !== 0 && fromLeft !== 0
      ? frontier.map((other) => (other === fromLeft ? fromUp : other))
      : [...frontier];
  next[column] = (openings & openingBits.down) !== 0 ? group : 0;
  next[leftSlot] = (openings & openingBits.right) !== 0 ? group : 0;
  const isConnected = isLastCell
    ? next.every((other) => other === 0)
    : next.includes(group);
  return isConnected ? renumberGroups(next) : null;
}

/**
 * 全部のパイプが輪なしで1つにつながる向きの組の数。
 * 左上から1マスずつ向きを決め、切り口のつながり方が同じものをまとめて数える。人の読みとは別の数え方なので、読みの確かめに使える。
 */
export function countPipePuzzleSolutions(board: PipePuzzleBoard): number {
  const { columns, pipes } = board;
  const { neighbors } = getPipePuzzleReadingGrid(board);
  const start = new Array<number>(columns + 1).fill(0);
  let counts = new Map([
    [start.join(), { frontier: start as Frontier, count: 1 }],
  ]);
  pipes.forEach((kind, cell) => {
    const orientations = listOrientations(kind).filter((openings) =>
      pipeDirections.every(
        (_, direction) =>
          ((openings >> direction) & 1) === 0 ||
          neighbors[cell * DIRECTION_COUNT + direction] !== NO_NEIGHBOR,
      ),
    );
    const nextCounts: typeof counts = new Map();
    for (const { frontier, count } of counts.values()) {
      for (const openings of orientations) {
        const next = placePipe(
          frontier,
          cell % columns,
          openings,
          cell === pipes.length - 1,
        );
        if (next === null) {
          continue;
        }
        const key = next.join();
        const known = nextCounts.get(key);
        nextCounts.set(key, {
          frontier: next,
          count: (known?.count ?? 0) + count,
        });
      }
    }
    counts = nextCounts;
  });
  return [...counts.values()].reduce((total, { count }) => total + count, 0);
}
