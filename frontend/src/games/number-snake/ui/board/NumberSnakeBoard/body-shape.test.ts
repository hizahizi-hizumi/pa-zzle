import { parseNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { listNumberSnakeLinks } from "@/games/number-snake/puzzle/rules";
import {
  getOutwardAngle,
  listBodyJoints,
  listBodyLinks,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";

function createLinks(rows: readonly string[]) {
  return listNumberSnakeLinks(rows.length, parseNumberSnakeNumbers(rows));
}

describe("listBodyLinks", () => {
  describe("隣り合う組が1つの場合", () => {
    const links = createLinks(["1 2 .", ". . .", ". . 9"]);

    test("マスの中心どうしを結ぶこと", () => {
      const bodyLinks = listBodyLinks(3, links);

      expect(bodyLinks).toEqual([{ number: 1, paths: ["M50 50L150 50"] }]);
    });
  });

  const crossingCases = [
    [
      "斜めに交わる2組のうち、小さい数字の組だけを途切れさせる",
      createLinks(["1 4 .", "3 2 .", ". . 9"]),
      [2, 1, 1],
    ],
    [
      "斜めの組が並ぶだけで交わらないときは、どの組も途切れさせない",
      createLinks(["1 . .", "3 2 .", ". 4 9"]),
      [1, 1, 1],
    ],
  ] as const;

  test.each(crossingCases)("%sこと", (_, links, expected) => {
    const pathCounts = listBodyLinks(3, links).map(({ paths }) => paths.length);

    expect(pathCounts).toEqual(expected);
  });
});

describe("listBodyJoints", () => {
  const links = createLinks(["1 2 .", ". 3 .", ". . 9"]);

  test("つながった数字だけを、1つずつ返すこと", () => {
    const joints = listBodyJoints(3, links);

    expect(joints).toEqual([
      { number: 1, x: 50, y: 50 },
      { number: 2, x: 150, y: 50 },
      { number: 3, x: 150, y: 150 },
    ]);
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
