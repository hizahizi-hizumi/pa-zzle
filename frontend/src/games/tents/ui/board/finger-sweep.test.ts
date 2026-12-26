import type { TentsBoardPoint } from "@/games/tents/ui/board/board-geometry";
import {
  findTappedCell,
  listSweptCells,
  moveFingerPress,
  startFingerPress,
} from "@/games/tents/ui/board/finger-sweep";

const size = 5;

function press(points: readonly [x: number, y: number][]) {
  const [start = { x: 0, y: 0 }, ...moves] = points.map(
    ([x, y]): TentsBoardPoint => ({ x, y }),
  );
  return moves.reduce(
    (current, point) => moveFingerPress(size, current, point),
    startFingerPress(size, start),
  );
}

describe("findTappedCell", () => {
  const cases: [string, [number, number][], number | null][] = [
    ["マスの中で離した", [[1.5, 2.5]], 11],
    [
      "隣のマスへ 0.14 だけ入って離した",
      [
        [1.9, 2.5],
        [2.14, 2.5],
      ],
      11,
    ],
    [
      "隣のマスへ 0.16 入って離した",
      [
        [1.9, 2.5],
        [2.16, 2.5],
      ],
      null,
    ],
    ["外の数字を押した", [[-0.4, 2.5]], null],
    ["数字の無い右の余白を押した", [[5.2, 2.5]], null],
  ];

  test.each(cases)("%s 指のタップしたマスを返すこと", (_, points, expected) => {
    const result = findTappedCell(size, press(points));

    expect(result).toBe(expected);
  });
});

describe("listSweptCells", () => {
  const cases: [string, [number, number][], number[]][] = [
    [
      "数字の無い右の余白から左へなぞった",
      [
        [5.2, 2.5],
        [3.5, 2.5],
      ],
      [14, 13],
    ],
    [
      "まだ隣のマスへ入っていない",
      [
        [1.5, 2.5],
        [1.9, 2.6],
      ],
      [],
    ],
    [
      "右へなぞった",
      [
        [1.5, 2.5],
        [2.5, 2.5],
        [3.5, 2.5],
      ],
      [11, 12, 13],
    ],
    [
      "1回の知らせで端まで飛んだ",
      [
        [0.5, 2.5],
        [4.5, 2.5],
      ],
      [10, 11, 12, 13, 14],
    ],
    [
      "上へなぞった",
      [
        [1.5, 2.5],
        [1.5, 0.5],
      ],
      [11, 6, 1],
    ],
    [
      "横へなぞり始めてから下へ曲げた",
      [
        [1.5, 2.5],
        [2.5, 2.5],
        [2.5, 4.5],
      ],
      [11, 12],
    ],
    [
      "右へなぞってから1マス戻した",
      [
        [1.5, 2.5],
        [3.5, 2.5],
        [2.5, 2.5],
      ],
      [11, 12],
    ],
    [
      "始めのマスを通り越して逆へ戻した",
      [
        [1.5, 2.5],
        [3.5, 2.5],
        [0.5, 2.5],
      ],
      [11, 10],
    ],
    [
      "盤面の外までなぞった",
      [
        [3.5, 2.5],
        [7, 2.5],
      ],
      [13, 14],
    ],
    [
      "行の数字からなぞった",
      [
        [-0.4, 2.5],
        [1.5, 2.5],
      ],
      [10, 11],
    ],
    [
      "行の数字の上を下へなぞった",
      [
        [-0.4, 0.5],
        [-0.4, 3.5],
      ],
      [],
    ],
  ];

  test.each(cases)(
    "%s 指の、始めのマスから今の位置までを返すこと",
    (_, points, expected) => {
      const result = listSweptCells(size, press(points));

      expect(result).toEqual(expected);
    },
  );
});
