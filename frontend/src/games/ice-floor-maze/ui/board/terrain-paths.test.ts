import { parseIceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  createIceFloorMazeEdgePath,
  listIceFloorMazeEnclosedOutsideCells,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";

const board = parseIceFloorMazeBoard(["x...", "..x.", "...."]);

describe("listIceFloorMazeEnclosedOutsideCells", () => {
  test("盤面に囲まれた盤面の外だけを選ぶこと", () => {
    const enclosed = listIceFloorMazeEnclosedOutsideCells(board);

    expect([...enclosed]).toEqual([6]);
  });
});

describe("createIceFloorMazeEdgePath", () => {
  const edges = createIceFloorMazeEdgePath(
    board,
    listIceFloorMazeEnclosedOutsideCells(board),
  ).match(/M\d+ \d+[hv]1/g);

  test("欠けた角のマスでは、外接の長方形ではなく、氷との境目に線を引くこと", () => {
    expect(edges).toEqual(expect.arrayContaining(["M0 1h1", "M1 0v1"]));
    expect(edges).not.toContain("M0 0h1");
    expect(edges).not.toContain("M0 0v1");
  });

  test("外周を1周つなぎ、盤面に囲まれた盤面の外の周りには引かないこと", () => {
    expect(edges).toHaveLength((board.width + board.height) * 2);
    expect(edges).not.toContain("M2 1h1");
  });
});
