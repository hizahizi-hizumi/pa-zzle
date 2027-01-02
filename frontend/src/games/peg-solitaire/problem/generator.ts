import {
  listPreviousPositions,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import { listCanonicalPositions } from "@/games/peg-solitaire/problem/generation/symmetry";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import { createProblemSeededRandom } from "@/games/problem-seed";

/** 候補を見る順と、図鑑の番号の順を決める。変えると問題集の全部が変わる。 */
export const PEG_SOLITAIRE_POOL_SEED = "20270102";

/** 鍵になる文字列ごとに決まる、0以上1未満の数。 */
export function pickPoolOrder(key: string): number {
  return createProblemSeededRandom(`${PEG_SOLITAIRE_POOL_SEED}:${key}`)();
}

/**
 * 1つにできる並びを、ペグの数ごとに全部並べる。1つのペグから逆向きに跳んで出会う並びを数え上げるので、もれは無い。
 * 盤の回転・裏返しで重なる並びは1つにまとめ、ペグの数ごとに、種で決まるでたらめな順にする。
 * 逆向きにでたらめに跳んで作ると、よく出会う並びに偏り、違う間違い方の問題が足りなくなる。
 */
export function listPegSolitaireCandidates(
  maximumPegCount: number,
): ReadonlyMap<number, readonly PegPosition[]> {
  const candidates = new Map<number, readonly PegPosition[]>();
  let positions = listCanonicalPositions(
    pegSolitaireCrossBoard.holes.map((_, holeIndex) => 2 ** holeIndex),
  );
  for (let pegCount = 1; pegCount <= maximumPegCount; pegCount += 1) {
    if (pegCount > 1) {
      positions = listCanonicalPositions(
        positions.values().flatMap(listPreviousPositions),
      );
    }
    candidates.set(pegCount, sortByPoolOrder(positions));
  }
  return candidates;
}

function sortByPoolOrder(positions: ReadonlySet<PegPosition>): PegPosition[] {
  return Array.from(positions, (position) => ({
    position,
    order: pickPoolOrder(String(position)),
  }))
    .sort(
      (left, right) =>
        left.order - right.order || left.position - right.position,
    )
    .map(({ position }) => position);
}
