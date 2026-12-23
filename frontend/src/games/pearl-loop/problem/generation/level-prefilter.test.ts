import { difficultyLevels } from "@/games/difficulty";
import { canReachPearlLoopDifficulty } from "@/games/pearl-loop/problem/generation/level-prefilter";
import researchCases from "@/games/pearl-loop/problem/generation/research-difficulty-cases.json";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";

describe("canReachPearlLoopDifficulty", () => {
  const classifiedCases = researchCases.cases.flatMap(({ rows, level }) =>
    rows && level ? [{ rows, level: String(level) }] : [],
  );

  test("分類されたレベルに当たる盤面を、落とさないこと", () => {
    const reachable = classifiedCases.map(({ rows, level }) =>
      difficultyLevels
        .filter(({ id }) =>
          canReachPearlLoopDifficulty(parsePearlLoopBoard(rows), id),
        )
        .some(({ id }) => id === level),
    );

    expect(reachable).toEqual(classifiedCases.map(() => true));
  });

  test("先読みの要らない盤面を、上のレベルの候補から落とすこと", () => {
    const board = parsePearlLoopBoard(classifiedCases[0]?.rows ?? []);

    const reachable = (["4", "5"] as const).map((difficulty) =>
      canReachPearlLoopDifficulty(board, difficulty),
    );

    expect(reachable).toEqual([false, false]);
  });
});
