import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import { solvePipePuzzleAsHuman } from "@/games/pipe-puzzle/problem/generation/human-solver";
import {
  playPipePuzzleByChasingWater,
  playPipePuzzleByGuessing,
  playPipePuzzleByWideningWater,
} from "@/games/pipe-puzzle/problem/generation/naive-solver";
import {
  listPipePuzzlePoolEntries,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";
import { createProblemSeededRandom } from "@/games/problem-seed";

function createPlay(difficulty: PipePuzzleDifficulty) {
  const { board } = toPipePuzzlePooledProblem(
    listPipePuzzlePoolEntries(difficulty)[0]!,
    difficulty,
  ).problem;
  const solve = solvePipePuzzleAsHuman(board);
  return {
    board,
    answer: solve.status === "solved" ? solve.answer : [],
    random: createProblemSeededRandom("naive"),
  };
}

describe("playPipePuzzleByWideningWater", () => {
  test("水を広げるだけでは、仮に向ける読みの要る問題を解き切れないこと", () => {
    const solved = playPipePuzzleByWideningWater(createPlay("5"));

    expect(solved).toBe(false);
  });
});

describe("playPipePuzzleByChasingWater", () => {
  const cases = [
    ["端と隣だけで解ける問題を、端と隣だけ読んで", "1", false],
    ["輪の読みが要る問題を、輪も読んで", "2", true],
  ] as const;

  test.each(cases)("%s、余分に回さず解くこと", (_, difficulty, readsShapes) => {
    const extraLapCount = playPipePuzzleByChasingWater(
      createPlay(difficulty),
      readsShapes,
    );

    expect(extraLapCount).toBe(0);
  });
});

describe("playPipePuzzleByGuessing", () => {
  const cases = [
    ["輪の読みまでで解ける問題", "2", false],
    ["2段先までの仮置きで解ける問題", "4", true],
  ] as const;

  test.each(cases)(
    "%sを、戻さず解くこと",
    (_, difficulty, readsShortTrials) => {
      const play = playPipePuzzleByGuessing(
        createPlay(difficulty),
        readsShortTrials,
      );

      expect(play).toEqual({
        solved: true,
        undoCount: 0,
        redirectedPipeCount: 0,
      });
    },
  );
});
