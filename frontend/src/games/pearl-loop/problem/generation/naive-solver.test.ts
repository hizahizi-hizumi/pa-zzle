import {
  playByDrawing,
  playByGuessing,
} from "@/games/pearl-loop/problem/generation/naive-solver";
import { createReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";
import researchCases from "@/games/pearl-loop/problem/generation/research-difficulty-cases.json";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

function createLevelBoard(level: number) {
  const found = researchCases.cases.find((each) => each.level === level);
  return createReadingBoard(parsePearlLoopBoard(found?.rows ?? []));
}

describe("素朴な解き方", () => {
  test("基本の読みで解ける盤面は、当てずに解くこと", () => {
    const play = playByGuessing(
      createLevelBoard(1),
      [],
      60,
      createProblemSeededRandom("naive"),
    );

    expect(play).toEqual({ solved: true, undoCount: 0 });
  });

  test("先読みの要る盤面では、当て推量を外したら戻しながら解くこと", () => {
    const board = createLevelBoard(5);

    const plays = Array.from({ length: 5 }, (_, attempt) =>
      playByGuessing(
        board,
        ["loop", "pair"],
        60,
        createProblemSeededRandom(`naive-${attempt}`),
      ),
    );

    expect(plays.some(({ solved }) => solved)).toBe(true);
    expect(plays.some(({ undoCount }) => undoCount > 0)).toBe(true);
  });

  test("読まずに引くと、レベル 5 の盤面を解けないこと", () => {
    const play = playByDrawing(
      createLevelBoard(5),
      300,
      createProblemSeededRandom("naive"),
    );

    expect(play.solved).toBe(false);
  });
});
