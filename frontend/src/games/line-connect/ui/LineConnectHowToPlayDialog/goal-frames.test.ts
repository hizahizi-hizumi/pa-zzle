import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectLine } from "@/games/line-connect/puzzle/state";
import { goalFigure } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { listLineConnectGoalFrames } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/goal-frames";
import { createStrokedLineConnectSession } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/stroke-session";

function toCells(line: LineConnectLine): readonly number[] {
  return line.flat().toSorted((left, right) => left - right);
}

describe("listLineConnectGoalFrames", () => {
  test("ゴールの盤面の途中の姿が、本番で線を1マスずつ引いた姿と一致すること", () => {
    const { board, routes } = goalFigure;
    const frames = listLineConnectGoalFrames(board, routes);

    const drawn = routes.flatMap((route, line) =>
      route
        .slice(1)
        .map(
          (_, index) =>
            createStrokedLineConnectSession(board, [
              ...routes.slice(0, line),
              route.slice(0, index + 2),
            ]).puzzleState.lines,
        ),
    );

    // 引きかけの線をどちらの丸の側に持つかは、見た目に出ない。
    expect(frames.slice(1).map(({ lines }) => lines.map(toCells))).toEqual(
      drawn.map((lines) => lines.map(toCells)),
    );
  });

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
