import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  findTsumeReversiPoolProblemFeatures,
  listTsumeReversiPoolEntries,
  listTsumeReversiPoolProblemIds,
  readTsumeReversiProblemFeatures,
  toTsumeReversiPooledProblem,
} from "@/games/tsume-reversi/problem/problem-pool";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listTsumeReversiPoolEntries(id).map(toTsumeReversiPooledProblem),
);

describe("toTsumeReversiPooledProblem", () => {
  const notation = "BW.B../BBWW../BBWW.W/BBBBW./BBBBW./BBBBB.";

  test("始めの盤を、問題と identity の両方に写すこと", () => {
    const pooled = toTsumeReversiPooledProblem([340, notation, 5, 1, 9]);

    expect(pooled).toEqual({
      problem: { initialBoard: parseTsumeReversiBoard(notation) },
      identity: {
        generatorVersion: "1",
        seed: notation,
        conditions: { emptyCount: 9 },
      },
      workload: { blackTurnCount: 5, whiteReplyCount: 1, readMoveCount: 9 },
    });
  });

  const levels = difficultyLevels.map(({ id }) => id);

  test.each(levels)(
    "レベル %s の全問が、白がどう打ち返しても、書いてある手数で全部黒にできること",
    (difficulty) => {
      const pooled = listTsumeReversiPoolEntries(difficulty).map(
        toTsumeReversiPooledProblem,
      );
      const counted = pooled.map(({ problem }) =>
        new TsumeReversiClearSearch().countBlackTurns(
          problem.initialBoard,
          "black",
        ),
      );

      expect(counted).toEqual(
        pooled.map(({ workload }) => workload.blackTurnCount),
      );
    },
  );
});

describe("readTsumeReversiProblemFeatures", () => {
  test("空いている角と、白い石を数えること", () => {
    const features = readTsumeReversiProblemFeatures({
      initialBoard: parseTsumeReversiBoard(
        ".WBBBB/BBBBB./BBWWBW/BWBWW./WW.WW./.W....",
      ),
    });

    expect(features).toEqual({ emptyCornerCount: 3, whiteStoneCount: 12 });
  });
});

describe("findTsumeReversiPoolProblemFeatures", () => {
  const { problem, identity } = toTsumeReversiPooledProblem(
    listTsumeReversiPoolEntries("1")[0]!,
  );
  const problemId = createProblemId(identity);

  test("その ID の問題の特徴を返すこと", () => {
    const features = findTsumeReversiPoolProblemFeatures("1", problemId);

    expect(features).toEqual(readTsumeReversiProblemFeatures(problem));
  });

  const unknownCases = [
    ["問題集に無い ID", "1", "unknown"],
    ["別の難易度の ID", "2", problemId],
  ] as const;

  test.each(unknownCases)(
    "%s には null を返すこと",
    (_, difficulty, unknownId) => {
      const features = findTsumeReversiPoolProblemFeatures(
        difficulty,
        unknownId,
      );

      expect(features).toBeNull();
    },
  );
});

describe("listTsumeReversiPoolProblemIds", () => {
  test("問題集の順に、互いに異なる問題 ID を返すこと", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listTsumeReversiPoolProblemIds(id),
    );

    expect(problemIds).toEqual(
      pooledProblems.map(({ identity }) => createProblemId(identity)),
    );
    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});
