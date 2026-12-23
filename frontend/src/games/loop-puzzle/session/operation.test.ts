import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  followLoopPuzzleOperations,
  type LoopPuzzleOperation,
} from "@/games/loop-puzzle/session/operation";
import {
  beginLoopPuzzleSessionStroke,
  createLoopPuzzleSession,
  cycleLoopPuzzleSessionEdge,
  endLoopPuzzleSessionStroke,
  type LoopPuzzleSession,
  moveLoopPuzzleSessionStroke,
} from "@/games/loop-puzzle/session/session";

/** 横の辺は 0〜5、縦の辺は 6〜11。点は1段に3つずつ、左上から 0〜8。 */
const session = createLoopPuzzleSession(
  { board: parseLoopPuzzleBoard(["3.", ".1"]) },
  0,
);

type Step = (session: LoopPuzzleSession) => LoopPuzzleSession;

function cycle(edge: number): Step {
  return (current) => cycleLoopPuzzleSessionEdge(current, edge, "forward", 0);
}

function begin(dot: number): Step {
  return (current) => beginLoopPuzzleSessionStroke(current, dot);
}

function move(dot: number): Step {
  return (current) => moveLoopPuzzleSessionStroke(current, dot, 0);
}

const end: Step = endLoopPuzzleSessionStroke;

function follow(steps: readonly Step[]): readonly LoopPuzzleOperation[] {
  return steps.reduce(
    ({ operations, current }, step) => {
      const next = step(current);
      return {
        operations: followLoopPuzzleOperations(operations, current, next),
        current: next,
      };
    },
    { operations: [] as readonly LoopPuzzleOperation[], current: session },
  ).operations;
}

describe("followLoopPuzzleOperations", () => {
  test.each([
    ["1回押した", [cycle(0)], ["line-drawn:0"]],
    ["2回押した", [cycle(0), cycle(0)], ["cross-marked:0"]],
    ["3回押した", [cycle(0), cycle(0), cycle(0)], ["emptied:0"]],
    [
      "続けてなぞった",
      [cycle(5), begin(0), move(1), move(4), move(5), end],
      ["line-drawn:0", "line-drawn:7", "line-drawn:3"],
    ],
    [
      "なぞって1つ戻った",
      [begin(0), move(1), move(0), end],
      ["line-drawn:0", "emptied:0"],
    ],
    ["既にある線をなぞった", [cycle(0), begin(0), move(1), end], []],
  ])("%s 後の知らせを、変わった順にすべて持つこと", (_, steps, expected) => {
    const operations = follow(steps);

    expect(operations.map(({ type, edge }) => `${type}:${edge}`)).toEqual(
      expected,
    );
  });
});
