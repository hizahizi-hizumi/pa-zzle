import {
  type DifficultyLevel,
  difficultyLevels,
  parseDifficultyLevel,
} from "@/games/difficulty";
import {
  arrangeTsumeReversiPool,
  describeTsumeReversiProblem,
  pickTsumeReversiPool,
} from "@/games/tsume-reversi/problem/generation/pool-rules";
import researchCases from "@/games/tsume-reversi/problem/generation/research-supply-cases.json";
import {
  formatTsumeReversiBoard,
  parseTsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board-notation";

// 期待値は docs/パズル/導入調査/詰めリバーシ/調査コード/tsume_reversi_supply.py の結果。
const researchCandidates = researchCases.candidates.map(
  ([gameIndex, level, notation, forcesReply]) => ({
    difficulty: parseDifficultyLevel(String(level))!,
    gameIndex: Number(gameIndex),
    board: parseTsumeReversiBoard(String(notation)),
    forcesReply: forcesReply === true,
  }),
);

function listCandidates(difficulty: DifficultyLevel) {
  return researchCandidates.filter(
    (candidate) => candidate.difficulty === difficulty,
  );
}

const picked = pickTsumeReversiPool(
  {
    "1": listCandidates("1"),
    "2": listCandidates("2"),
    "3": listCandidates("3"),
    "4": listCandidates("4"),
    "5": listCandidates("5"),
  },
  researchCases.perLevel,
);

describe("pickTsumeReversiPool", () => {
  test("導入調査と同じ候補を、同じ理由と順番で除くこと", () => {
    const dropped = picked.dropped.map(
      ({ difficulty, candidate, reason, against }) => [
        Number(difficulty),
        candidate.gameIndex,
        formatTsumeReversiBoard(candidate.board),
        reason,
        Number(against),
      ],
    );

    expect(dropped).toEqual(researchCases.dropped);
  });
});

describe("arrangeTsumeReversiPool", () => {
  const levels = difficultyLevels.map(({ id }) => id);

  test.each(levels)(
    "レベル %s で、導入調査と同じ問題を同じ順に並べ、手順も同じになること",
    (difficulty) => {
      const arranged = arrangeTsumeReversiPool(
        difficulty,
        picked.levels[difficulty],
      ).map(({ gameIndex, board }) => [
        gameIndex,
        describeTsumeReversiProblem(board).turnLine,
      ]);

      expect(arranged).toEqual(researchCases.chosen[difficulty]);
    },
  );
});
