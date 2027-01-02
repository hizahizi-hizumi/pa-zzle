import researchCases from "@/games/tsume-reversi/problem/generation/research-difficulty-cases.json";
import { listTsumeReversiCandidates } from "@/games/tsume-reversi/problem/generator";
import { formatTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

describe("listTsumeReversiCandidates", () => {
  const researchProblems = researchCases.cases.map(
    ([gameIndex, level, notation]) =>
      [Number(gameIndex), String(level), String(notation)] as const,
  );

  test("導入調査の全問が、同じ番号の対局から、同じレベルで採れること", () => {
    const missing = researchProblems.filter(
      ([gameIndex, level, notation]) =>
        !listTsumeReversiCandidates(gameIndex).some(
          (candidate) =>
            candidate.status === "accepted" &&
            candidate.difficulty === level &&
            formatTsumeReversiBoard(candidate.board) === notation,
        ),
    );

    expect(missing).toEqual([]);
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
