import { listLightsOffMinimumSolutions } from "@/games/lights-off/problem/generation/minimum-solutions";
import {
  type LightsOffBoard,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  applyLightsOffPresses,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

type MinimumPresses = { pressCount: number; solutionCount: number };

function toKey(cellIndices: readonly number[]): number {
  return cellIndices.reduce((key, cellIndex) => key | (1 << cellIndex), 0);
}

function toFlags(key: number, cellCount: number): LightsOffCellFlags {
  return Array.from(
    { length: cellCount },
    (_, cellIndex) => ((key >> cellIndex) & 1) === 1,
  );
}

function countCells(key: number): number {
  return key.toString(2).replaceAll("0", "").length;
}

/** 押し方を全部試し、できる明かりごとに、いちばん少ない押すマスの数と、その数の押し方の数を求める。 */
function mapEveryMinimum(board: LightsOffBoard): Map<number, MinimumPresses> {
  const cellCount = board.size * board.size;
  const affectedKeys = Array.from({ length: cellCount }, (_, cellIndex) =>
    toKey(listLightsOffAffectedCells(board, cellIndex)),
  );
  const holes = toKey(board.holeCellIndices);
  const minimums = new Map<number, MinimumPresses>();
  for (let presses = 0; presses < 2 ** cellCount; presses += 1) {
    if ((presses & holes) !== 0) {
      continue;
    }
    const lights = affectedKeys.reduce(
      (key, affected, cellIndex) =>
        ((presses >> cellIndex) & 1) === 1 ? key ^ affected : key,
      0,
    );
    const pressCount = countCells(presses);
    const known = minimums.get(lights);
    if (known === undefined || pressCount < known.pressCount) {
      minimums.set(lights, { pressCount, solutionCount: 1 });
    } else if (pressCount === known.pressCount) {
      known.solutionCount += 1;
    }
  }
  return minimums;
}

describe("listLightsOffMinimumSolutions", () => {
  const boards = [
    ["穴の無い3×3の盤", ["---", "---", "---"]],
    ["真ん中に穴のある3×3の盤", ["---", "-.-", "---"]],
    ["同じ明かりを16通りに消せる4×4の盤", ["----", "----", "----", "----"]],
    ["穴のある4×4の盤", ["----", "-.--", "--.-", "----"]],
  ] as const;
  const problems = boards.map(([name, rows]) => {
    const { board } = parseLightsOffGrid(rows);
    const cellCount = board.size * board.size;
    const holes = toKey(board.holeCellIndices);
    const random = createProblemSeededRandom("lights-off-minimum");
    return {
      name,
      board,
      cellCount,
      minimums: mapEveryMinimum(board),
      lightKeys: Array.from(
        { length: 60 },
        () => Math.floor(random() * 2 ** cellCount) & ~holes,
      ),
    };
  });

  test.each(problems)(
    "$nameで、押し方を全部試したときの最少の数と通り数に一致し、消せない明かりでは空を返すこと",
    ({ board, cellCount, minimums, lightKeys }) => {
      const found = lightKeys.map((key) => {
        const lights = toFlags(key, cellCount);
        const solutions = listLightsOffMinimumSolutions(board, lights);
        return {
          clearing: solutions.every(
            (presses) =>
              !applyLightsOffPresses(board, lights, presses).includes(true),
          ),
          pressCounts: [
            ...new Set(
              solutions.map(
                (presses) => listFlaggedLightsOffCells(presses).length,
              ),
            ),
          ],
          solutionCount: new Set(solutions.map(String)).size,
        };
      });

      expect(found).toEqual(
        lightKeys.map((key) => {
          const minimum = minimums.get(key);
          return {
            clearing: true,
            pressCounts: minimum === undefined ? [] : [minimum.pressCount],
            solutionCount: minimum?.solutionCount ?? 0,
          };
        }),
      );
    },
  );

  describe("押した数より少なく消せる5×5の盤の場合", () => {
    const { board, flags: presses } = parseLightsOffGrid([
      "##-##",
      "-----",
      "##-##",
      "-----",
      "##-#-",
    ]);
    const lights = applyLightsOffPresses(
      board,
      presses.map(() => false),
      presses,
    );

    test("作るときに押したマスの数ではなく、いちばん少ない数の押し方を返すこと", () => {
      const solutions = listLightsOffMinimumSolutions(board, lights);

      const pressCounts = solutions.map(
        (solution) => listFlaggedLightsOffCells(solution).length,
      );

      expect(pressCounts).toEqual([1]);
    });
  });
});
