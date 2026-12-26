import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  getThreadPath,
  listThreadTrails,
} from "@/games/pearl-loop/ui/board/thread-path";

describe("listThreadTrails", () => {
  const grid = { columns: 4, rows: 3 };

  test.each([
    [
      "両端のある1本の糸",
      ["╶─┐・", "・・│・", "・・╵・"],
      [{ cells: [0, 1, 2, 6, 10], closed: false }],
    ],
    [
      "離れた糸と輪",
      ["┌┐╶╴", "└┘・・", "・・・・"],
      [
        { cells: [2, 3], closed: false },
        { cells: [0, 1, 5, 4], closed: true },
      ],
    ],
    [
      "枝分かれした糸",
      ["╶┬╴・", "・╵・・", "・・・・"],
      [
        { cells: [0, 1], closed: false },
        { cells: [1, 2], closed: false },
        { cells: [1, 5], closed: false },
      ],
    ],
    [
      "1つのマスで枝分かれした輪",
      ["┌┐・・", "└┼╴・", "・╵・・"],
      [
        { cells: [5, 1, 0, 4, 5], closed: false },
        { cells: [5, 6], closed: false },
        { cells: [5, 9], closed: false },
      ],
    ],
  ])("%sを、1本ずつの糸に分けること", (_, threadRows, expected) => {
    const trails = listThreadTrails(grid, parsePearlLoopThreads(threadRows));

    expect(trails).toEqual(expected);
  });
});

describe("getThreadPath", () => {
  test("曲がる所を、角の手前から丸く描くこと", () => {
    const path = getThreadPath(
      [
        { x: 0.5, y: 0.5 },
        { x: 1.5, y: 0.5 },
        { x: 1.5, y: 1.5 },
      ],
      false,
    );

    expect(path).toBe("M0.5 0.5L1.26 0.5Q1.5 0.5 1.5 0.74L1.5 1.5");
  });

  test("両端を、となりの点までの長さの割合だけ手前で止めること", () => {
    const path = getThreadPath(
      [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
      ],
      false,
      0.25,
    );

    expect(path).toBe("M0.5 0L1.5 0");
  });

  test("輪は、始まりの継ぎ目を角に置かずに閉じること", () => {
    const path = getThreadPath(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      true,
    );

    expect(path).toBe(
      "M0.5 0L0.76 0Q1 0 1 0.24L1 0.76Q1 1 0.76 1L0.24 1Q0 1 0 0.76L0 0.24Q0 0 0.24 0Z",
    );
  });
});
