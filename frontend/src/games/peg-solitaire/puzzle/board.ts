export type PegSolitairePosition = { row: number; column: number };

/** 穴の番号は `holes` の並びの番号。本番の盤だけでなく、遊び方の図の小さい盤も表す。 */
export type PegSolitaireBoard = {
  rowCount: number;
  columnCount: number;
  holes: readonly PegSolitairePosition[];
};

/** 穴の番号ごとに、ペグが刺さっているか。 */
export type PegSolitairePegs = readonly boolean[];

/** 穴の無い所では null。 */
export function findPegSolitaireHole(
  { holes }: PegSolitaireBoard,
  { row, column }: PegSolitairePosition,
): number | null {
  const holeIndex = holes.findIndex(
    (hole) => hole.row === row && hole.column === column,
  );
  return holeIndex === -1 ? null : holeIndex;
}

export function countPegSolitairePegs(pegs: PegSolitairePegs): number {
  return pegs.filter(Boolean).length;
}
