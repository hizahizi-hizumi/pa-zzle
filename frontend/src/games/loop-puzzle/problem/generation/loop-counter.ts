import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";

/** 状態を 32bit の整数で持てる、横の数の上限。 */
const MAXIMUM_COLUMNS = 8;

/** 下へ出ている線の、つながり方。同じ線の両端を、左から見て `opening`・`closing` とする。 */
const plug = { none: 0, opening: 1, closing: 2 } as const;
const plugBits = 2;
const plugMask = 0b11;

/** `solutionCount` は 2 で打ち切る。`peakStateCount` は、同時に持った状態の数の最大。 */
export type LoopPuzzleLoopCount = {
  solutionCount: number;
  peakStateCount: number;
};

/**
 * 数字に合う1つの輪の数を、読みを使わずに数える。
 * 点を左上から1つずつ見て、右と下へ線を出すかを決め、同じ状態をまとめる動的計画法なので、打ち切りの上限が要らない。
 * 状態は、列ごとに下へ出ている線のつながり方・右へ出ている線・数字のあるマスの上の辺・輪が閉じたかの印。
 */
export function countLoopPuzzleLoops({
  columns,
  rows,
  clues,
}: LoopPuzzleBoard): LoopPuzzleLoopCount {
  if (columns > MAXIMUM_COLUMNS) {
    throw new RangeError(`columns must be at most ${MAXIMUM_COLUMNS}`);
  }
  const rightShift = plugBits * (columns + 1);
  const downMask = (1 << rightShift) - 1;
  const topShift = rightShift + plugBits;
  const closedFlag = 1 << (topShift + columns);

  function readClue(row: number, column: number): number | null {
    return row >= 0 && row < rows && column < columns
      ? (clues[row * columns + column] ?? null)
      : null;
  }
  function readPlug(plugs: number, column: number): number {
    return (plugs >> (plugBits * column)) & plugMask;
  }

  /** `opening` どうし・`closing` どうしをつないだとき、残る端の向きを入れ替える。 */
  function swapPartner(
    plugs: number,
    base: number,
    column: number,
    left: number,
  ): number {
    const step = left === plug.opening ? 1 : -1;
    let position = column;
    let depth = left === plug.closing ? -1 : 0;
    while (true) {
      if (left === plug.opening || position !== column) {
        const value = readPlug(plugs, position);
        depth +=
          Number(value === plug.opening) - Number(value === plug.closing);
        if (depth === 0) {
          return base ^ (plugMask << (plugBits * position));
        }
      }
      position += step;
    }
  }

  let states = new Map<number, number>([[0, 1]]);
  let peakStateCount = 1;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const next = new Map<number, number>();
      const hasRight = column < columns;
      const hasDown = row < rows;
      const clueAbove = readClue(row - 1, column);
      const keepsTop = hasRight && readClue(row, column) !== null;
      const topFlag = 1 << (topShift + column);

      for (const [state, count] of states) {
        const plugs = state & downMask;
        const left = (state >> rightShift) & plugMask;
        const up = readPlug(state, column);
        const top = hasRight && (state & topFlag) !== 0 ? 1 : 0;
        const base = plugs & ~(plugMask << (plugBits * column));
        const rest =
          state &
          ~downMask &
          ~(plugMask << rightShift) &
          (hasRight ? ~topFlag : -1);

        function advance(downPlugs: number, right: number, flag = 0): void {
          if (clueAbove !== null) {
            const upRight = readPlug(plugs, column + 1);
            const lineCount =
              top + Number(up > 0) + Number(upRight > 0) + Number(right > 0);
            if (lineCount !== clueAbove) {
              return;
            }
          }
          const nextState =
            downPlugs |
            (right << rightShift) |
            rest |
            flag |
            (keepsTop && right > 0 ? topFlag : 0);
          next.set(nextState, Math.min((next.get(nextState) ?? 0) + count, 2));
        }

        if ((state & closedFlag) !== 0) {
          advance(0, plug.none);
        } else if (left === plug.none && up === plug.none) {
          advance(base, plug.none);
          if (hasRight && hasDown) {
            advance(base | (plug.opening << (plugBits * column)), plug.closing);
          }
        } else if (left === plug.none || up === plug.none) {
          const end = left | up;
          if (hasDown) {
            advance(base | (end << (plugBits * column)), plug.none);
          }
          if (hasRight) {
            advance(base, end);
          }
        } else if (left === plug.opening && up === plug.closing) {
          // 同じ線の両端。ほかに線が無いときだけ、つないで輪を閉じてよい。
          if (base === 0) {
            advance(0, plug.none, closedFlag);
          }
        } else if (left === plug.closing && up === plug.opening) {
          advance(base, plug.none);
        } else {
          advance(swapPartner(plugs, base, column, left), plug.none);
        }
      }
      states = next;
      peakStateCount = Math.max(peakStateCount, states.size);
    }
  }
  let solutionCount = 0;
  for (const [state, count] of states) {
    if ((state & closedFlag) !== 0) {
      solutionCount = Math.min(solutionCount + count, 2);
    }
  }
  return { solutionCount, peakStateCount };
}
