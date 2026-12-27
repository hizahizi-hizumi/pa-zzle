import { playFleetPuzzleByGuessing } from "@/games/fleet-puzzle/problem/generation/naive-solver";
import { createFleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";
import researchCases from "@/games/fleet-puzzle/problem/generation/research-difficulty-cases.json";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

function readCaseOf(assessment: string) {
  const found = researchCases.cases.find(
    (researchCase) => researchCase.assessment === assessment,
  );
  return createFleetPuzzleReadingBoard(
    parseFleetPuzzleBoard(found?.board ?? ""),
  );
}

const undoLimit = 2_000;

describe("playFleetPuzzleByGuessing", () => {
  test("先読みの要らない盤面を、船の一覧も読めば1回も置き違えずに解くこと", () => {
    const result = playFleetPuzzleByGuessing(
      readCaseOf("level-2"),
      { seesViolations: true, readsFleet: true },
      createProblemSeededRandom("naive-fleet"),
      undoLimit,
    );

    expect(result).toEqual({ guessCount: 0, undoCount: 0, solved: true });
  });

  test.each([true, false])(
    "先読みの要る盤面を、当てずっぽうに置いて戻しながら解くこと（知らせが見える: %s）",
    (seesViolations) => {
      const result = playFleetPuzzleByGuessing(
        readCaseOf("level-3"),
        { seesViolations, readsFleet: false },
        createProblemSeededRandom("naive-guess"),
        undoLimit,
      );

      expect(result.solved).toBe(true);
      expect(result.guessCount).toBeGreaterThan(result.undoCount);
    },
  );

  test("戻す数の上限に達したら、解けていないと返すこと", () => {
    const result = playFleetPuzzleByGuessing(
      readCaseOf("level-5"),
      { seesViolations: true, readsFleet: false },
      createProblemSeededRandom("naive-limit"),
      1,
    );

    expect(result).toMatchObject({ undoCount: 1, solved: false });
  });
});
