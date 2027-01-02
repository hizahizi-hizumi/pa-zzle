import {
  findPegSolitaireHole,
  type PegSolitaireBoard,
  type PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";

/** 右と下だけを見れば、上下左右に隣り合う組を1回ずつ数えられる。 */
const neighborOffsets = [
  { row: 0, column: 1 },
  { row: 1, column: 0 },
] as const;

/** 上下左右につながったペグのまとまりの数。斜めに隣り合うだけのペグは、別のまとまりに数える。 */
export function countPegSolitaireClusters(
  board: PegSolitaireBoard,
  pegs: PegSolitairePegs,
): number {
  const clusterByHole = new Map(
    pegs.flatMap((peg, holeIndex) =>
      peg ? [[holeIndex, holeIndex] as const] : [],
    ),
  );
  for (const holeIndex of [...clusterByHole.keys()]) {
    const { row, column } = board.holes[holeIndex]!;
    for (const offset of neighborOffsets) {
      const neighbor = findPegSolitaireHole(board, {
        row: row + offset.row,
        column: column + offset.column,
      });
      const merged =
        neighbor === null ? undefined : clusterByHole.get(neighbor);
      if (merged === undefined) {
        continue;
      }
      for (const [member, cluster] of clusterByHole) {
        if (cluster === merged) {
          clusterByHole.set(member, clusterByHole.get(holeIndex)!);
        }
      }
    }
  }
  return new Set(clusterByHole.values()).size;
}
