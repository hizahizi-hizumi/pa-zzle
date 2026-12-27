import { parseIceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  createIceFloorMazeWallPath,
  listIceFloorMazeEnclosedOutsideCells,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";

const board = parseIceFloorMazeBoard(["x...", "..x.", "...."]);

describe("listIceFloorMazeEnclosedOutsideCells", () => {
  test("盤面に囲まれた盤面の外だけを選ぶこと", () => {
    const enclosed = listIceFloorMazeEnclosedOutsideCells(board);

    expect([...enclosed]).toEqual([6]);
  });
});

describe("createIceFloorMazeWallPath", () => {
  const parts = createIceFloorMazeWallPath(
    board,
    listIceFloorMazeEnclosedOutsideCells(board),
    0.25,
  ).match(/M[^M]+/g);

  test("欠けた角のマスでは、外接の長方形ではなく、氷との境目に沿わせること", () => {
    expect(parts).toEqual(
      expect.arrayContaining(["M0 0.75h1v0.25h-1Z", "M0.75 0h0.25v1h-0.25Z"]),
    );
    expect(parts).not.toContain("M0 -0.25h1v0.25h-1Z");
  });

  test("外周を角まで1周つなぎ、盤面に囲まれた盤面の外の周りには置かないこと", () => {
    const sideCount = (board.width + board.height) * 2;
    const outerCornerCount = 5;

    expect(parts).toHaveLength(sideCount + outerCornerCount);
  });
});
