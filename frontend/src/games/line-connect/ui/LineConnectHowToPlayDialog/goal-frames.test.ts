import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import { listLineConnectGoalFrames } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/goal-frames";

describe("listLineConnectGoalFrames", () => {
  test("線を番号の順に1マスずつ延ばし、つながった姿だけに知らせを付けること", () => {
    const frames = listLineConnectGoalFrames(
      parseLineConnectBoard(["A.A", "BB."]),
      [
        [0, 1, 2],
        [3, 4],
      ],
    );

    expect(
      frames.map(({ lines, heldHead, notice }) => ({
        paths: lines.map(([path]) => path),
        head: heldHead?.cell ?? null,
        connected: notice?.line ?? null,
      })),
    ).toEqual([
      { paths: [[], []], head: null, connected: null },
      { paths: [[0, 1], []], head: 1, connected: null },
      { paths: [[0, 1, 2], []], head: null, connected: 0 },
      {
        paths: [
          [0, 1, 2],
          [3, 4],
        ],
        head: null,
        connected: 1,
      },
    ]);
  });
});
