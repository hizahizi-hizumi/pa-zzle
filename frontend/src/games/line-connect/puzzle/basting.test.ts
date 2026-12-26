import {
  cutLineConnectBastings,
  drawLineConnectBastingGrip,
  findLineConnectJoinedTail,
  findLineConnectOpenTip,
  gripLineConnectBasting,
  type LineConnectBastingGrip,
  stepLineConnectBastingGrip,
} from "@/games/line-connect/puzzle/basting";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectLines } from "@/games/line-connect/puzzle/state";

// 0  1  2  3
// 4  5  6  7
// 8  9 10 11
// 12 13 14 15
const board = parseLineConnectBoard(["A..A", "....", "....", "B..B"]);
const lines: LineConnectLines = [
  [[0, 1, 2], []],
  [[], []],
];

function createGrip(path: readonly number[]): LineConnectBastingGrip {
  return { line: null, path, gripped: path, others: [] };
}

describe("gripLineConnectBasting", () => {
  const basting = [4, 5, 6, 10, 14];
  const other = [8, 12];
  const cases = [
    ["始めの端", 4, 0, [14, 10, 6, 5, 4], []],
    ["終わりの端", 14, 13, [4, 5, 6, 10, 14], []],
    ["端の隣から近い端の向き", 5, 4, [14, 10, 6, 5], []],
    ["途中から始めの向き", 6, 5, [14, 10, 6], [[4, 5]]],
    ["途中から終わりの向き", 6, 10, [4, 5, 6], [[10, 14]]],
    ["角を斜めに始めの向き", 10, 5, [14, 10], [[4, 5, 6]]],
    ["角を斜めに終わりの向き", 5, 10, [4, 5], [[6, 10, 14]]],
    ["始めに近い途中から線を離れる向き", 5, 1, [14, 10, 6, 5], []],
    ["真ん中から線を離れる向き", 6, 2, [4, 5, 6], [[10, 14]]],
    ["空いたマス", 9, 13, [9], [basting]],
  ] as const;

  test.each(cases)(
    "%sへ握ると、握る側と、残す線を返すこと",
    (_, cell, toward, path, rest) => {
      const grip = gripLineConnectBasting([basting, other], cell, toward);

      expect(grip.path).toEqual(path);
      expect(grip.others).toHaveLength(rest.length + 1);
      expect(grip.others).toEqual(expect.arrayContaining([other, ...rest]));
    },
  );
});

describe("findLineConnectJoinedTail", () => {
  const cases = [
    ["端に入った所", [[4, 5, 6, 7]], [0, 4], [5, 6, 7]],
    ["反対の端に入った所", [[4, 5, 6, 7]], [3, 7], [6, 5, 4]],
    ["端から沿って進んだ途中", [[4, 5, 6, 7]], [0, 4, 5], [6, 7]],
    ["端から反対の端まで着いた所", [[4, 5, 6, 7]], [0, 4, 5, 6, 7], []],
    ["端で曲がって離れた所", [[4, 5, 6, 7]], [0, 4, 8], []],
    ["途中に入った所", [[4, 5, 6, 7]], [1, 5], []],
    [
      "横切って切った残りの端に入った所",
      [[1, 5, 9, 10, 11]],
      [12, 8, 9, 13, 14, 10],
      [11],
    ],
  ] as const;

  test.each(cases)(
    "%sで、先端より先につながる線を返すこと",
    (_, bastings, path, expected) => {
      const tail = findLineConnectJoinedTail(bastings, path);

      expect(tail).toEqual(expected);
    },
  );
});

describe("cutLineConnectBastings", () => {
  const bastings = [[4, 5, 6, 7, 11]];
  const cases = [
    [
      "途中を通ると、両側が残る",
      6,
      [
        [4, 5],
        [7, 11],
      ],
    ],
    ["端の隣を通ると、1マスの切れ端は残らない", 5, [[6, 7, 11]]],
    ["端を通ると、端だけが無くなる", 4, [[5, 6, 7, 11]]],
    ["触れなければ、変わらない", 9, bastings],
  ] as const;

  test.each(cases)("%sこと", (_, crossedCell, expected) => {
    const cut = cutLineConnectBastings(bastings, new Set([crossedCell]));

    expect(cut).toEqual(expected);
  });
});

describe("drawLineConnectBastingGrip", () => {
  const cases = [
    [
      "2マス以上なら、残す",
      [6, 5],
      [
        [8, 9],
        [6, 5],
      ],
    ],
    ["1マスに縮めば、残さない", [6], [[8, 9]]],
  ] as const;

  test.each(cases)("握っている下書きの線が%sこと", (_, path, expected) => {
    const drawn = drawLineConnectBastingGrip({
      ...createGrip(path),
      others: [[8, 9]],
    });

    expect(drawn).toEqual(expected);
  });
});

describe("findLineConnectOpenTip", () => {
  const connected: LineConnectLines = [
    [[0, 1, 2, 3], []],
    [[], []],
  ];
  const cases = [
    ["線の先端", lines, 2, { line: 0, side: 0, path: [0, 1, 2] }],
    ["まだ引いていない側の丸", lines, 3, { line: 0, side: 1, path: [3] }],
    ["線を引いた側の丸", lines, 0, null],
    ["線の途中", lines, 1, null],
    ["つながった線の丸", connected, 3, null],
    ["空いたマス", lines, 5, null],
  ] as const;

  test.each(cases)(
    "%sが、下書きの線をつなげる先端かを返すこと",
    (_, drawnLines, cell, expected) => {
      const tip = findLineConnectOpenTip(board, drawnLines, cell);

      expect(tip).toEqual(
        expected === null ? null : expect.objectContaining(expected),
      );
    },
  );
});

describe("stepLineConnectBastingGrip", () => {
  const cases = [
    ["空いた隣のマス", [5, 6], 7, { kind: "extended", path: [5, 6, 7] }],
    ["直前のマス", [5, 6], 5, { kind: "retracted", path: [5] }],
    ["離れたマス", [5, 6], 8, { kind: "rejected", reason: "not-adjacent" }],
    [
      "自分の線の、直前でないマス",
      [5, 6, 10, 9],
      5,
      { kind: "rejected", reason: "own-line" },
    ],
    ["線の途中", [6, 5], 1, { kind: "rejected", reason: "stitched-line" }],
    [
      "線を引いた側の丸",
      [5, 4],
      0,
      { kind: "rejected", reason: "other-terminal" },
    ],
    [
      "線の先端",
      [5, 6],
      2,
      {
        kind: "joined",
        tip: { line: 0, side: 0, path: [0, 1, 2, 6, 5], otherPath: [3] },
      },
    ],
  ] as const;

  test.each(cases)("%sへ進む結果を返すこと", (_, path, cell, expected) => {
    const step = stepLineConnectBastingGrip(
      board,
      lines,
      createGrip(path),
      cell,
    );

    expect(step).toEqual(expected);
  });
});
