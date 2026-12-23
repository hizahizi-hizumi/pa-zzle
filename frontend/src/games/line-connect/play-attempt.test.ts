import { createLineConnectPlayAttemptProgress } from "@/games/line-connect/play-attempt";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  createLineConnectSession,
  type LineConnectSession,
} from "@/games/line-connect/session/session";

const problem = {
  board: parseLineConnectBoard([
    "AB...",
    "....B",
    ".CD..",
    "....C",
    "..D..",
    ".A...",
  ]),
};
const session: LineConnectSession = {
  ...createLineConnectSession(problem, 1_000),
  puzzleState: {
    lines: [
      [
        [0, 5],
        [26, 25],
      ],
      [[1, 2, 3, 4, 9], []],
      [[], []],
      [[], []],
    ],
    bastings: [],
    stroke: null,
    selectedCell: null,
  },
  rerouteCount: 1,
  undoCount: 2,
  restartCount: 3,
  inputCount: 9,
};

describe("createLineConnectPlayAttemptProgress", () => {
  test("離れた時点までの時間・つないだ線・計数を進み具合にすること", () => {
    const progress = createLineConnectPlayAttemptProgress(session, 41_000);

    expect(progress).toEqual({
      elapsedMs: 40_000,
      connectedLineCount: 1,
      lineCount: 4,
      rerouteCount: 1,
      undoCount: 2,
      restartCount: 3,
      inputCount: 9,
    });
  });
});
