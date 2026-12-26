import { parseHitofudePuzzleBoard } from "@/games/hitofude-puzzle/puzzle/board";
import {
  getGridPath,
  getHolePath,
  getOutlinePath,
  getPaperPath,
} from "@/games/hitofude-puzzle/ui/board/board-paper";

describe("getPaperPath", () => {
  const board = parseHitofudePuzzleBoard(["S . #", ". # .", ". . ."]);

  test("穴のマスを、1マスずつ切り抜くこと", () => {
    const path = getPaperPath(board);

    expect(path).toMatch(/ZM2 0h1v1h-1ZM1 1h1v1h-1Z$/);
  });

  test("穴のある角だけを丸めないこと", () => {
    const path = getPaperPath(board);

    expect(path).toContain("H3Q3 0 3 0V");
    expect(path).not.toContain("Q0 0 0 0");
  });
});

describe("getHolePath", () => {
  const board = parseHitofudePuzzleBoard(["S . #", ". # #", ". . #"]);

  test("見せない右の列の穴を除いて、穴のマスを塗ること", () => {
    const path = getHolePath(board, 2);

    expect(path).toBe("M1 1h1v1h-1Z");
  });
});

describe("getGridPath", () => {
  const board = parseHitofudePuzzleBoard(["S .", ". #"]);

  test("通れるマスどうしの境目にだけ線を引くこと", () => {
    const path = getGridPath(board);

    expect(path).toBe("M1 0v1M0 1h1");
  });
});

describe("getOutlinePath", () => {
  const board = parseHitofudePuzzleBoard(["S .", ". #"]);

  test("通れるマスと、穴か盤面の外との境目にだけ線を引くこと", () => {
    const path = getOutlinePath(board);

    expect(path).toBe("M0 0h1M0 0v1M1 0h1M2 0v1M1 1h1M1 1v1M0 2h1M0 1v1");
  });
});
