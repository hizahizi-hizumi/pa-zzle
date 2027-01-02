import {
  boardOrientations,
  mapPipePuzzleCells,
  orientPipePuzzleBoard,
} from "@/games/pipe-puzzle/problem/generation/board-orientation";
import { solvePipePuzzleAsHuman } from "@/games/pipe-puzzle/problem/generation/human-solver";
// docs/パズル/導入調査/パイプパズル/調査コード/pipe_puzzle_supply.expected.json の全部の対。
import researchCases from "@/games/pipe-puzzle/problem/generation/research-similarity-cases.json";
import {
  createPipePuzzleSimilarityForms,
  isSimilarPipePuzzle,
  measurePipePuzzleDistance,
} from "@/games/pipe-puzzle/problem/generation/similarity";
import { decodePipePuzzleBoard } from "@/games/pipe-puzzle/problem/problem-pool";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";

function createForms(encodedPipes: string, answer: string) {
  return createPipePuzzleSimilarityForms(
    decodePipePuzzleBoard(encodedPipes),
    Array.from(answer, (openings) => Number.parseInt(openings, 16)),
  );
}

function solveForms(board: PipePuzzleBoard) {
  const solve = solvePipePuzzleAsHuman(board);
  return createPipePuzzleSimilarityForms(
    board,
    solve.status === "solved" ? solve.answer : [],
  );
}

describe("measurePipePuzzleDistance", () => {
  test("調査の全部の対で、調査と同じ考えどころ・違い・似ているかの判定になること", () => {
    const measured = researchCases.map(({ pipes, answers }) => {
      const left = createForms(pipes[0]!, answers[0]!);
      const right = createForms(pipes[1]!, answers[1]!);
      const { whole, corePipeCount } = measurePipePuzzleDistance(left, right);
      return {
        pipes,
        answers,
        readingKinds: [left.readingKind, right.readingKind],
        corePipeCounts: [left.corePipeCount, right.corePipeCount],
        ...whole,
        corePipeCount,
        similar: isSimilarPipePuzzle(left, right),
      };
    });

    expect(measured).toEqual(researchCases);
  });

  const board = decodePipePuzzleBoard(researchCases.at(-1)!.pipes[0]!);
  const sameSizeOrientations = boardOrientations
    .slice(1)
    .filter(
      (orientation) =>
        mapPipePuzzleCells(board, orientation).columns === board.columns,
    );

  test.each(sameSizeOrientations)(
    "向きを変えただけの盤（%o）との違いが、どれも0になること",
    (orientation) => {
      const distance = measurePipePuzzleDistance(
        solveForms(board),
        solveForms(orientPipePuzzleBoard(board, orientation)),
      );

      expect(distance).toEqual({
        whole: { cellCount: 0, jointCount: 0 },
        corePipeCount: 0,
      });
    },
  );

  test("大きさの違う盤では、考えどころだけを比べること", () => {
    const small = solveForms(decodePipePuzzleBoard("ece/tec/csc"));

    const { whole } = measurePipePuzzleDistance(small, solveForms(board));

    expect(whole).toBeNull();
  });
});
