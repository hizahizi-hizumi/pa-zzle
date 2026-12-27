import { parseNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { listNumberSnakeLinks } from "@/games/number-snake/puzzle/rules";
import {
  getOutwardAngle,
  listBodySegments,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";

function createFigure(rows: readonly string[]) {
  const numbers = parseNumberSnakeNumbers(rows);
  const size = rows.length;
  return { size, numbers, links: listNumberSnakeLinks(size, numbers) };
}

describe("listBodySegments", () => {
  describe("曲がり角と、離れた最後の数字のある盤面の場合", () => {
    const { size, numbers, links } = createFigure(["1 2 .", ". 3 .", ". . 9"]);

    test("隣の節との境までを、つながった側にだけ伸ばすこと", () => {
      const segments = listBodySegments(size, numbers, links);

      expect(segments.map(({ number, body }) => [number, body?.path])).toEqual([
        [1, "M50 50L100 50"],
        [2, "M98 50L125 50Q150 50 150 75L150 100"],
        [3, "M150 98L150 150"],
        [9, undefined],
      ]);
    });
  });

  describe("曲がり角の前後で、隣までの長さが違う盤面の場合", () => {
    const { size, numbers, links } = createFigure(["1 . .", ". 2 3", ". . 9"]);

    test("半分ずつの胴を、同じまん中から始め、伸ばす丸い先を境で止めること", () => {
      const bend = listBodySegments(size, numbers, links)[1]?.body;

      expect(bend?.beforeHalf).toEqual({
        path: "M150 143.75Q137.5 137.5 125 125L98 98",
        roundTipReach: expect.closeTo(0.556, 2),
      });
      expect(bend?.afterHalf).toEqual({
        path: "M150 143.75Q162.5 150 175 150L200 150",
        roundTipReach: expect.closeTo(0.448, 2),
      });
    });
  });

  describe("数字の順とマスの並びが違う盤面の場合", () => {
    const { size, numbers, links } = createFigure(["1 4 .", "3 2 .", ". . 9"]);

    test("数字の小さい順に重ねること", () => {
      const segments = listBodySegments(size, numbers, links);

      expect(segments.map(({ number }) => number)).toEqual([1, 2, 3, 4, 9]);
    });
  });

  describe("頭としっぽと曲がり角がつながっている盤面の場合", () => {
    const { size, numbers, links } = createFigure(["1 2 .", ". 3 .", "9 8 ."]);

    test("数字を、曲がり角では内側へ、頭としっぽではつながる側へ寄せること", () => {
      const segments = listBodySegments(size, numbers, links);
      const offsets = new Map(
        segments.map(({ number, numberOffset }) => [number, numberOffset]),
      );

      expect([1, 2, 9].map((number) => offsets.get(number))).toEqual([
        { x: 4, y: expect.closeTo(0) },
        { x: -6.25, y: 6.25 },
        { x: 13, y: expect.closeTo(0) },
      ]);
    });
  });
});

describe("getOutwardAngle", () => {
  const cases = [
    ["右の数字とつながると、左", 4, 5, 180],
    ["左上の数字とつながると、右下", 4, 0, 45],
    ["つながる前は、盤の中心の反対", 2, null, -45],
    ["つながる前の中央では、上", 4, null, -90],
  ] as const;

  test.each(cases)(
    "%sを向くこと",
    (_, cellIndex, neighborCellIndex, expected) => {
      const angle = getOutwardAngle(3, cellIndex, neighborCellIndex);

      expect(angle).toBe(expected);
    },
  );
});
