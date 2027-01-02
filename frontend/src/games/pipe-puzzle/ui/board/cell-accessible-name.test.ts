import {
  getPipePuzzleCellAccessibleName,
  type PipePuzzleCellView,
} from "@/games/pipe-puzzle/ui/board/cell-accessible-name";

describe("getPipePuzzleCellAccessibleName", () => {
  const dryCurve: PipePuzzleCellView = {
    kind: "curve",
    turn: 2,
    locked: false,
    watered: false,
    source: false,
  };
  const cases: [string, PipePuzzleCellView, string][] = [
    ["水の届かないパイプ", dryCurve, "2行3列 口下左 水なし"],
    [
      "水の届いた固定したパイプ",
      { ...dryCurve, kind: "end", turn: 0, watered: true, locked: true },
      "2行3列 口上 水あり 固定",
    ],
    [
      "しずくのマス",
      { ...dryCurve, kind: "tee", turn: 3, watered: true, source: true },
      "2行3列 口上右左 しずくのマス",
    ],
  ];

  test.each(cases)(
    "%sを、位置・口の向き・水・固定の順に伝えること",
    (_, view, expected) => {
      const name = getPipePuzzleCellAccessibleName({ row: 1, column: 2 }, view);

      expect(name).toBe(expected);
    },
  );
});
