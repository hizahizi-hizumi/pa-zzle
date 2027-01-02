import type { NumberPyramidPoolProblem } from "@/games/number-pyramid/problem/generation/pool-rules";
import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 大きさごとの順を保ち、件数の比で均等に混ぜる。同じ所に来たら、小さい盤を先にする。 */
export function interleaveNumberPyramidSizes<Item>(
  items: readonly Item[],
  getSize: (item: Item) => number,
): Item[] {
  return [...Map.groupBy(items, getSize)]
    .flatMap(([size, group]) =>
      group.map((item, index) => ({
        item,
        size,
        place: (index + 0.5) / group.length,
      })),
    )
    .sort((left, right) => left.place - right.place || left.size - right.size)
    .map(({ item }) => item);
}

function getBaseSize({ candidate }: NumberPyramidPoolProblem): number {
  return candidate.baseValues.length;
}

/** 考え始める盤の形が前の問題と同じなら、同じ大きさの、入れ替えても隣と重ならない問題と入れ替える。 */
function separateSamePositions(
  initial: readonly NumberPyramidPoolProblem[],
): NumberPyramidPoolProblem[] {
  const placed = [...initial];

  function differsFromNeighbors(index: number): boolean {
    const { position } = placed[index]!;
    return (
      placed[index - 1]?.position !== position &&
      placed[index + 1]?.position !== position
    );
  }
  function swap(one: number, other: number): void {
    [placed[one], placed[other]] = [placed[other]!, placed[one]!];
  }
  /** 後ろを近い順に、その後に前を近い順に挙げる。 */
  function listPartners(index: number): number[] {
    const following = [...placed.keys()].slice(index + 1);
    const preceding = [...placed.keys()].slice(0, index - 1).reverse();
    return [...following, ...preceding].filter(
      (other) => getBaseSize(placed[other]!) === getBaseSize(placed[index]!),
    );
  }

  for (let index = 1; index < placed.length; index += 1) {
    if (placed[index]!.position !== placed[index - 1]!.position) {
      continue;
    }
    for (const partner of listPartners(index)) {
      swap(index, partner);
      if (differsFromNeighbors(index) && differsFromNeighbors(partner)) {
        break;
      }
      swap(index, partner);
    }
  }
  return placed;
}

/** 図鑑の番号で、同じ大きさと同じ形の盤が固まらないように、レベルの中を並べる。 */
export function arrangeNumberPyramidLevel(
  problems: readonly NumberPyramidPoolProblem[],
): NumberPyramidPoolProblem[] {
  const shuffled = [...Map.groupBy(problems, getBaseSize)].flatMap(
    ([baseSize, group]) =>
      shuffleProblemValues(
        group,
        createProblemSeededRandom(`number-pyramid-order-${baseSize}`),
      ),
  );
  return separateSamePositions(
    interleaveNumberPyramidSizes(shuffled, getBaseSize),
  );
}
