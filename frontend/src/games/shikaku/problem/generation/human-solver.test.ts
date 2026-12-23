import {
  isShikakuLookahead,
  traceShikakuHeldReadings,
  traceShikakuHumanSolve,
} from "@/games/shikaku/problem/generation/human-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import researchCases from "@/games/shikaku/problem/generation/research-difficulty-cases.json";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

function toReadingBoard(encodedBoard: string) {
  return createShikakuReadingBoard(parseShikakuBoard(encodedBoard.split("/")));
}

const researchBoards = researchCases.cases.map(({ board }) =>
  toReadingBoard(board),
);

describe("traceShikakuHumanSolve", () => {
  test("調査の全問で、先読みの種類・消えた置き方・止まった所が調査と一致すること", () => {
    const lookaheads = researchBoards.map((board) =>
      traceShikakuHumanSolve(board)
        .steps.filter(({ reading }) => isShikakuLookahead(reading))
        .map((step) => [
          step.reading,
          step.removedPlacementCount,
          step.openClueCount,
          step.openCellCount,
        ]),
    );

    expect(lookaheads).toEqual(
      researchCases.cases.map((researchCase) => researchCase.lookaheads),
    );
  });

  const unsolvedCases = [
    ["答えが2つある盤面は止まる", "2./.2", "stuck"],
    ["切り分けられない盤面は行き詰まる", "3./..", "contradiction"],
  ] as const;

  test.each(unsolvedCases)("%sこと", (_, encodedBoard, expected) => {
    const { status } = traceShikakuHumanSolve(toReadingBoard(encodedBoard));

    expect(status).toBe(expected);
  });
});

describe("traceShikakuHeldReadings", () => {
  test("調査の全問で、次の四角が決まるまでに重ねる読みの回数が調査と一致すること", () => {
    const heldReadings = researchBoards.map((board) =>
      traceShikakuHeldReadings(board)?.map(({ readingCount, usesLookahead }) =>
        usesLookahead ? -readingCount : readingCount,
      ),
    );

    expect(heldReadings).toEqual(
      researchCases.cases.map((researchCase) => researchCase.heldReadings),
    );
  });

  test("置き方の無い数字がある盤面では、数えずに null を返すこと", () => {
    const heldReadings = traceShikakuHeldReadings(toReadingBoard("5./.2"));

    expect(heldReadings).toBeNull();
  });
});
