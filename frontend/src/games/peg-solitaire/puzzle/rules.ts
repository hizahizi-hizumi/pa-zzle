import {
  countPegSolitairePegs,
  findPegSolitaireHole,
  type PegSolitaireBoard,
  type PegSolitairePegs,
} from "@/games/peg-solitaire/puzzle/board";

/** どれも穴の番号。`from` のペグが `over` のペグを跳び越えて `to` へ移り、`over` のペグは消える。 */
export type PegSolitaireJump = { from: number; over: number; to: number };

const jumpDirections = [
  { row: -1, column: 0 },
  { row: 0, column: -1 },
  { row: 0, column: 1 },
  { row: 1, column: 0 },
] as const;

export function listPegSolitaireJumpsFrom(
  board: PegSolitaireBoard,
  pegs: PegSolitairePegs,
  from: number,
): PegSolitaireJump[] {
  const start = board.holes[from];
  if (start === undefined || !pegs[from]) {
    return [];
  }
  return jumpDirections.flatMap((direction) => {
    const [over, to] = [1, 2].map((distance) =>
      findPegSolitaireHole(board, {
        row: start.row + direction.row * distance,
        column: start.column + direction.column * distance,
      }),
    );
    return over != null && to != null && pegs[over] && !pegs[to]
      ? [{ from, over, to }]
      : [];
  });
}

export function listPegSolitaireJumps(
  board: PegSolitaireBoard,
  pegs: PegSolitairePegs,
): PegSolitaireJump[] {
  return pegs.flatMap((_, holeIndex) =>
    listPegSolitaireJumpsFrom(board, pegs, holeIndex),
  );
}

export function findPegSolitaireJump(
  board: PegSolitaireBoard,
  pegs: PegSolitairePegs,
  from: number,
  to: number,
): PegSolitaireJump | null {
  return (
    listPegSolitaireJumpsFrom(board, pegs, from).find(
      (jump) => jump.to === to,
    ) ?? null
  );
}

export function isPegSolitaireCleared(pegs: PegSolitairePegs): boolean {
  return countPegSolitairePegs(pegs) === 1;
}

/** どのペグも跳べない。最後の1つになった盤は、跳べなくても行き詰まりに数えない。 */
export function isPegSolitaireStuck(
  board: PegSolitaireBoard,
  pegs: PegSolitairePegs,
): boolean {
  return (
    !isPegSolitaireCleared(pegs) &&
    listPegSolitaireJumps(board, pegs).length === 0
  );
}
