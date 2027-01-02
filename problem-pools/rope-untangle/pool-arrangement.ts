import { normalizeRopeOrder } from "@/games/rope-untangle/problem/generation/rope-state-space";
import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

type RopeHoles = readonly [number, number];

/** 輪の回転と裏返しの全部。穴の番号を、写した先の番号にする。 */
export function listRingTurns(
  holeCount: number,
): readonly ((hole: number) => number)[] {
  return [1, -1].flatMap((direction) =>
    Array.from(
      { length: holeCount },
      (_, shift) => (hole: number) =>
        (direction * hole + shift + holeCount) % holeCount,
    ),
  );
}

function turnRope(
  turn: (hole: number) => number,
  [first, second]: RopeHoles,
): RopeHoles {
  return [turn(first), turn(second)];
}

/**
 * ロープを1本抜いた残りを、回転と裏返しでそろえた鍵。1本ごとに1つ。
 * 同じ鍵を持つ2問は、回転か裏返しで同じ問題か、ロープ1本だけが違う問題になる。
 */
export function listNearProblemKeys({
  board: { holeCount, pinnedHoles },
  ropes,
}: RopeUntangleArrangement): string[] {
  const turns = listRingTurns(holeCount);
  const keys = ropes.map((removed) => {
    const rest = ropes
      .filter(({ id }) => id !== removed.id)
      .map(({ holes }) => holes);
    const pins = pinnedHoles.filter((hole) => !removed.holes.includes(hole));
    const variants = turns.map((turn) =>
      JSON.stringify([
        normalizeRopeOrder(
          holeCount,
          rest.map((rope) => turnRope(turn, rope)),
        ),
        pins.map(turn).toSorted((first, second) => first - second),
      ]),
    );
    return `${holeCount}:${variants.toSorted()[0]!}`;
  });
  return [...new Set(keys)];
}

/** 続けて出ると似て見えるか。回転と裏返しを含めて、半分より多いロープが同じ所にある。上下は見ない。 */
export function looksSimilarRopeProblem(
  first: RopeUntangleArrangement,
  second: RopeUntangleArrangement,
): boolean {
  const { holeCount } = first.board;
  if (
    holeCount !== second.board.holeCount ||
    first.ropes.length !== second.ropes.length
  ) {
    return false;
  }
  const partners = new Map(
    first.ropes.flatMap(({ holes: [from, to] }) => [
      [from, to],
      [to, from],
    ]),
  );
  return listRingTurns(holeCount).some((turn) => {
    const sharedCount = second.ropes.filter(({ holes }) => {
      const [from, to] = turnRope(turn, holes);
      return partners.get(from) === to;
    }).length;
    return sharedCount * 2 > first.ropes.length;
  });
}

const RECENT_PROBLEM_COUNT = 3;
const PICKING_RANGE = 60;

type Arranged = { arrangement: RopeUntangleArrangement };

function looksSimilarToAny(
  { arrangement }: Arranged,
  others: readonly Arranged[],
): boolean {
  return others.some((other) =>
    looksSimilarRopeProblem(arrangement, other.arrangement),
  );
}

/** 直前の数問と似て見える問題の位置。 */
export function listSimilarPositions(problems: readonly Arranged[]): number[] {
  return [...problems.entries()].flatMap(([index, problem]) =>
    looksSimilarToAny(
      problem,
      problems.slice(Math.max(0, index - RECENT_PROBLEM_COUNT), index),
    )
      ? [index]
      : [],
  );
}

/** 前後の数問のどれとも似ない所のうち、いちばん後ろ。無ければ末尾。 */
function findInsertionPosition(
  problem: Arranged,
  arranged: readonly Arranged[],
): number {
  for (let position = arranged.length; position >= 0; position -= 1) {
    const neighbors = arranged.slice(
      Math.max(0, position - RECENT_PROBLEM_COUNT),
      position + RECENT_PROBLEM_COUNT,
    );
    if (!looksSimilarToAny(problem, neighbors)) {
      return position;
    }
  }
  return arranged.length;
}

/**
 * 作る条件の組を件数の比で順に回して並べ、直前の数問と似て見える問題は、似ない問題が先に来るまで後ろへ送る。
 * 終わりまで送られて残った問題は、前後と似ない所へ戻す。並びを決めるのに難しさは使わない。
 */
export function arrangeRopeUntanglePool<Problem extends Arranged>(
  groups: readonly (readonly Problem[])[],
): Problem[] {
  const waiting = groups
    .flatMap((group, groupIndex) =>
      group.map((problem, index) => ({
        problem,
        groupIndex,
        turn: (index + 0.5) / group.length,
      })),
    )
    .toSorted(
      (first, second) =>
        first.turn - second.turn || first.groupIndex - second.groupIndex,
    )
    .map(({ problem }) => problem);
  const arranged: Problem[] = [];
  while (waiting.length > 0) {
    const recent = arranged.slice(-RECENT_PROBLEM_COUNT);
    const picked = waiting
      .slice(0, PICKING_RANGE)
      .findIndex((problem) => !looksSimilarToAny(problem, recent));
    if (picked >= 0) {
      arranged.push(...waiting.splice(picked, 1));
    } else {
      const problem = waiting.shift()!;
      arranged.splice(findInsertionPosition(problem, arranged), 0, problem);
    }
  }
  return arranged;
}
