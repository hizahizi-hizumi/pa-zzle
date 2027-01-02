import researchCases from "@/games/tsume-reversi/problem/generation/research-difficulty-cases.json";
import { listTsumeReversiCandidates } from "@/games/tsume-reversi/problem/generator";
import { formatTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

function isListed(games: readonly number[][], gameIndex: number): boolean {
  return games.some(([listed]) => listed === gameIndex);
}

describe("listTsumeReversiCandidates", () => {
  const researchProblems = researchCases.cases.map(
    ([gameIndex, level, notation]) =>
      [Number(gameIndex), String(level), String(notation)] as const,
  );

  const { lostEdge, randomClearRate } = researchCases.excludedAfterResearch;
  const expectedOutcomes = researchProblems.map(([gameIndex, level]) => {
    if (isListed(lostEdge, gameIndex)) return "unsupported";
    return isListed(randomClearRate, gameIndex)
      ? "unlisted-combination"
      : level;
  });

  test("導入調査の問題が、同じ番号の対局から同じレベルで採れ、調査の後に変えた決まりで外した問題だけが、その理由で除かれること", () => {
    const outcomes = researchProblems.map(([gameIndex, , notation]) => {
      const candidate = listTsumeReversiCandidates(gameIndex).find(
        ({ board }) => formatTsumeReversiBoard(board) === notation,
      );
      return candidate?.status === "accepted"
        ? candidate.difficulty
        : candidate?.reason;
    });

    expect(outcomes).toEqual(expectedOutcomes);
  });

  test("空きが10マスまでの盤だけを、対局の終わりに近い順に返すこと", () => {
    const emptyCounts = listTsumeReversiCandidates(51).map(
      ({ board }) =>
        formatTsumeReversiBoard(board).replaceAll(/[^.]/g, "").length,
    );

    expect(emptyCounts.length).toBeGreaterThan(1);
    expect(emptyCounts).toEqual(
      emptyCounts.toSorted((left, right) => left - right),
    );
    expect(Math.max(...emptyCounts)).toBeLessThanOrEqual(10);
  });
});
