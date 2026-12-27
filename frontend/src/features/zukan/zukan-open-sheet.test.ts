import type {
  GameZukan,
  ZukanDifficultySection,
  ZukanProblem,
} from "@/features/zukan/zukan-collection";
import { findZukanOpenSection } from "@/features/zukan/zukan-open-sheet";
import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";

function solved(
  difficulty: DifficultyLevel,
  problemId: string,
  bestScore: number,
): ZukanProblem {
  return {
    kind: "solved",
    number: 1,
    difficulty,
    problemId,
    bestScore,
    fastestElapsedMs: 60_000,
    fewestMoves: null,
    fewestMistakes: null,
    firstCompletedAt: 0,
  };
}

function unsolved(
  difficulty: DifficultyLevel,
  problemId: string,
  attempted = false,
): ZukanProblem {
  return { kind: "unsolved", number: 1, difficulty, problemId, attempted };
}

function createZukan(
  problemsByDifficulty: Partial<Record<DifficultyLevel, ZukanProblem[]>>,
  latestPlayedDifficulty: DifficultyLevel | null,
): GameZukan {
  const sections = difficultyLevels.map(({ id }): ZukanDifficultySection => {
    const problems = problemsByDifficulty[id] ?? [];
    return {
      difficulty: id,
      problems,
      solvedCount: problems.filter(({ kind }) => kind === "solved").length,
    };
  });
  return { sections, problemCount: 0, solvedCount: 0, latestPlayedDifficulty };
}

const zukan = createZukan(
  {
    "1": [solved("1", "a", 100), unsolved("1", "b", true)],
    "3": [solved("3", "c", 85), solved("3", "d", 70), unsolved("3", "e")],
  },
  "3",
);

describe("findZukanOpenSection", () => {
  test("最後にクリアまたは離脱した難易度の台紙を返すこと", () => {
    const section = findZukanOpenSection(zukan);

    expect(section?.difficulty).toBe("3");
  });

  test("選んだ難易度があれば、その台紙を返すこと", () => {
    const section = findZukanOpenSection(zukan, "1");

    expect(section?.difficulty).toBe("1");
  });

  describe("遊んだことが無い場合", () => {
    const unplayedZukan = createZukan({ "2": [unsolved("2", "f")] }, null);

    test("問題のある最も低い難易度の台紙を返すこと", () => {
      const section = findZukanOpenSection(unplayedZukan);

      expect(section?.difficulty).toBe("2");
    });
  });
});
