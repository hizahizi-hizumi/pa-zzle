import {
  playLineConnectByDrawing,
  playLineConnectByGuessing,
} from "@/games/line-connect/problem/generation/naive-solver";
import { getLineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import researchCases from "@/games/line-connect/problem/generation/research-cases.json";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

function prepare(level: string) {
  const { rows } = researchCases.cases.find(
    (researchCase) => researchCase.level === level,
  )!;
  const { width, height, pairs } = parseLineConnectBoard(rows);
  return { grid: getLineConnectReadingGrid(width, height), pairs };
}

const easy = prepare("1");
const hard = prepare("5");

describe("playLineConnectByDrawing", () => {
  test("先を読まない引き直しで、レベル1の盤面を解くこと", () => {
    const result = playLineConnectByDrawing(
      easy.grid,
      easy.pairs,
      createProblemSeededRandom("drawing"),
    );

    expect(result.solved).toBe(true);
    expect(result.drawnLineRatio).toBeGreaterThanOrEqual(1);
  });

  test("同じ乱数で、同じ結果になること", () => {
    const results = [0, 1].map(() =>
      playLineConnectByDrawing(
        hard.grid,
        hard.pairs,
        createProblemSeededRandom("drawing-again"),
      ),
    );

    expect(results[0]).toEqual(results[1]);
  });
});

describe("playLineConnectByGuessing", () => {
  test("通り道の数だけで決まる盤面を、戻さずに解くこと", () => {
    const result = playLineConnectByGuessing(
      easy.grid,
      easy.pairs,
      createProblemSeededRandom("guessing"),
      false,
    );

    expect(result).toEqual({ solved: true, undoCount: 0 });
  });

  test.each([false, true])(
    "同じ乱数で、同じ結果になること（1手先を読む: %s）",
    (readsAhead) => {
      const results = [0, 1].map(() =>
        playLineConnectByGuessing(
          hard.grid,
          hard.pairs,
          createProblemSeededRandom("guessing-again"),
          readsAhead,
        ),
      );

      expect(results[0]).toEqual(results[1]);
    },
  );
});
