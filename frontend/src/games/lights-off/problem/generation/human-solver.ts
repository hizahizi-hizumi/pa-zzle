import {
  type CellSet,
  countCells,
  emptyCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";

/** 仮に決めてから先を追う長さの上限。これより長く追わないと決まらない問題は、頭の中で読み切れないとみなす。 */
export const LIGHTS_OFF_DEEPEST_READING = 4;

/**
 * 押すマスを決める1段。同じ段で決まるマスは、全部まとめて1段と数えるので、見る順に依らない。
 * - `depth`: 0 なら、1つのマスとその周りか、離れた1つの形を見るだけで決まる。1以上なら、あるマスを仮に押す（押さない）と決め、そこから続けて
 *   決まるマスをこの回数だけ追うと、食い違うマスが出る。
 * - `checkedCellCount`: 1つのマスを決めるのに、押すかどうかを頭に置くマスの数。`depth` が 0 なら、決めるそのマスの1つ。
 */
export type LightsOffReadingStep = {
  depth: number;
  checkedCellCount: number;
  pressedCells: readonly number[];
};

export type LightsOffReadingTrace = {
  solved: boolean;
  steps: readonly LightsOffReadingStep[];
};

/** 今の明かりと、押すかどうかがまだ決まっていないマス。 */
type Position = { lights: boolean[]; undecided: boolean[] };

type Decision = {
  cellIndex: number;
  pressed: boolean;
  /** この決定を求めた、点いている（消えている）マス。 */
  sourceCell: number;
};

/** 決まっていないマスが周りに1つだけ残ったマスから、そのマスを押すかが決まる。点いていれば押し、消えていれば押さない。 */
function listDecisions(
  { crosses }: LightsOffReadingBoard,
  { lights, undecided }: Position,
): Decision[] {
  return crosses.flatMap((cross, sourceCell) => {
    const open = cross.filter((cellIndex) => undecided[cellIndex]);
    return open.length === 1
      ? [{ cellIndex: open[0]!, pressed: lights[sourceCell]!, sourceCell }]
      : [];
  });
}

/** 離れて見える十字と輪から、押すマスが分かる。周りの消えたマスから押さないと決まるマスは除く。 */
function listShapeDecisions(
  { knownShapes }: LightsOffReadingBoard,
  { lights, undecided }: Position,
  decisions: readonly Decision[],
): Decision[] {
  const skippedCells = new Set(
    decisions.flatMap(({ cellIndex, pressed }) => (pressed ? [] : [cellIndex])),
  );
  return knownShapes
    .filter(
      ({ pressedCells, surroundingCells, litCells }) =>
        pressedCells.every((cellIndex) => undecided[cellIndex]) &&
        surroundingCells.every(
          (cellIndex) => lights[cellIndex] === litCells.has(cellIndex),
        ),
    )
    .flatMap(({ pressedCells }) => pressedCells)
    .filter((cellIndex) => !skippedCells.has(cellIndex))
    .map((cellIndex) => ({ cellIndex, pressed: true, sourceCell: cellIndex }));
}

/** 周りのマスが全部決まったのに点いたままのマス。 */
function listContradictions(
  { crosses }: LightsOffReadingBoard,
  { lights, undecided }: Position,
): number[] {
  return crosses.flatMap((cross, cellIndex) =>
    lights[cellIndex] && !cross.some((other) => undecided[other])
      ? [cellIndex]
      : [],
  );
}

function decide(
  { crosses }: LightsOffReadingBoard,
  { lights, undecided }: Position,
  cellIndex: number,
  pressed: boolean,
): void {
  undecided[cellIndex] = false;
  if (pressed) {
    for (const affectedCell of crosses[cellIndex]!) {
      lights[affectedCell] = !lights[affectedCell];
    }
  }
}

/** 1つのマスを仮に決めて、食い違うまで追う。食い違わないか、上限まで追っても分からなければ `null`。 */
function refute(
  board: LightsOffReadingBoard,
  position: Position,
  cellIndex: number,
  pressed: boolean,
): { depth: number; checkedCellCount: number } | null {
  const { crosses } = board;
  const assumed: Position = {
    lights: [...position.lights],
    undecided: [...position.undecided],
  };
  /** 仮に決めたマスと、そこから決まったマスごとの、決めるのに頭に置いたマス。 */
  const reasons = new Map<number, CellSet>();

  function gatherReasons(sourceCell: number): CellSet {
    return crosses[sourceCell]!.reduce(
      (cells, other) => cells | (reasons.get(other) ?? emptyCellSet),
      emptyCellSet,
    );
  }

  decide(board, assumed, cellIndex, pressed);
  reasons.set(cellIndex, 1n << BigInt(cellIndex));
  for (let depth = 1; depth <= LIGHTS_OFF_DEEPEST_READING; depth += 1) {
    const decisions = new Map<number, { pressed: boolean; reason: CellSet }>();
    for (const decision of listDecisions(board, assumed)) {
      const reason =
        (1n << BigInt(decision.cellIndex)) | gatherReasons(decision.sourceCell);
      const known = decisions.get(decision.cellIndex);
      // 押すとも押さないとも決まるマスは、押したことにして追うと、次の段で食い違う。
      if (
        known === undefined ||
        (decision.pressed && !known.pressed) ||
        (decision.pressed === known.pressed &&
          countCells(reason) < countCells(known.reason))
      ) {
        decisions.set(decision.cellIndex, {
          pressed: decision.pressed,
          reason,
        });
      }
    }
    if (decisions.size === 0) {
      return null;
    }
    for (const [decidedCell, decision] of decisions) {
      decide(board, assumed, decidedCell, decision.pressed);
      reasons.set(decidedCell, decision.reason);
    }
    const contradictions = listContradictions(board, assumed);
    if (contradictions.length > 0) {
      return {
        depth,
        checkedCellCount: Math.min(
          ...contradictions.map((contradiction) =>
            countCells(gatherReasons(contradiction)),
          ),
        ),
      };
    }
  }
  return null;
}

function readByAssumption(
  board: LightsOffReadingBoard,
  position: Position,
): { depth: number; checkedCellCount: number; decisions: Decision[] } | null {
  const refutations = position.undecided.flatMap((isUndecided, cellIndex) =>
    isUndecided
      ? [true, false].flatMap((pressed) => {
          const refutation = refute(board, position, cellIndex, pressed);
          return refutation ? [{ ...refutation, cellIndex, pressed }] : [];
        })
      : [],
  );
  if (refutations.length === 0) {
    return null;
  }
  const depth = Math.min(...refutations.map((found) => found.depth));
  const shallowest = refutations.filter((found) => found.depth === depth);
  return {
    depth,
    checkedCellCount: Math.min(
      ...shallowest.map(({ checkedCellCount }) => checkedCellCount),
    ),
    decisions: shallowest.map(({ cellIndex, pressed }) => ({
      cellIndex,
      pressed: !pressed,
      sourceCell: cellIndex,
    })),
  };
}

/**
 * 残った明かりだけを見て、押すマスを1つずつ決めていく人。
 * - 点いているマスとその上下左右は奇数回、消えているマスとその上下左右は偶数回押す。同じマスは2度押さない。
 * - ほかの明かりから離れた十字は真ん中を、輪は中の2マスを押す。その読みが外れる問題は、読み切れないとする。
 * - 押すと決めたマスはすぐ押す。押さないと決めたマスは覚えておく。
 * - 上下左右も含めて明かりの無いマスは、押さないとみなす。
 * - 押すマスの数は知らないので、残りの数は手がかりに使わない。
 */
export function readLightsOffProblem(
  board: LightsOffReadingBoard,
  initialLights: readonly boolean[],
): LightsOffReadingTrace {
  const position: Position = {
    lights: [...initialLights],
    undecided: initialLights.map(() => true),
  };
  const steps: LightsOffReadingStep[] = [];
  const unsolved = { solved: false, steps };

  while (position.lights.includes(true)) {
    board.crosses.forEach((cross, cellIndex) => {
      position.undecided[cellIndex] &&= cross.some(
        (other) => position.lights[other],
      );
    });
    if (listContradictions(board, position).length > 0) {
      return unsolved;
    }
    const seenCells = listDecisions(board, position);
    const seen = [
      ...seenCells,
      ...listShapeDecisions(board, position, seenCells),
    ];
    const { depth, checkedCellCount, decisions } =
      seen.length > 0
        ? { depth: 0, checkedCellCount: 1, decisions: seen }
        : (readByAssumption(board, position) ?? {
            depth: 0,
            checkedCellCount: 0,
            decisions: [],
          });
    const verdicts = new Map(
      decisions.map(({ cellIndex, pressed }) => [cellIndex, pressed]),
    );
    if (
      decisions.length === 0 ||
      decisions.some(
        ({ cellIndex, pressed }) => verdicts.get(cellIndex) !== pressed,
      )
    ) {
      return unsolved;
    }
    for (const [cellIndex, pressed] of verdicts) {
      decide(board, position, cellIndex, pressed);
    }
    steps.push({
      depth,
      checkedCellCount,
      pressedCells: [...verdicts].flatMap(([cellIndex, pressed]) =>
        pressed ? [cellIndex] : [],
      ),
    });
  }
  return { solved: true, steps };
}
