import { parseNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { listNumberSnakeLinks } from "@/games/number-snake/puzzle/rules";
import {
  _private,
  getOutwardAngle,
  listBodyJoints,
  listBodyLinks,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";

const { listUnderpassNumbers } = _private;

function createLinks(rows: readonly string[]) {
  return listNumberSnakeLinks(rows.length, parseNumberSnakeNumbers(rows));
}

describe("listBodyLinks", () => {
  test("隣り合う組を、マスの中心どうしで結ぶこと", () => {
    const links = createLinks(["1 2 .", ". . .", ". . 9"]);

    const bodyLinks = listBodyLinks(3, links);

    expect(bodyLinks).toEqual([{ number: 1, paths: ["M50 50L150 50"] }]);
  });

  test("斜めに交わる2組のうち、小さい数字の組だけを途切れさせること", () => {
    const links = createLinks(["1 4 .", "3 2 .", ". . 9"]);

    const pathCounts = listBodyLinks(3, links).map(({ number, paths }) => [
      number,
      paths.length,
    ]);

    expect(pathCounts).toEqual([
      [1, 2],
      [2, 1],
      [3, 1],
    ]);
  });
});

describe("listBodyJoints", () => {
  test("つながった数字だけを、1つずつ返すこと", () => {
    const links = createLinks(["1 2 .", ". 3 .", ". . 9"]);

    const joints = listBodyJoints(3, links);

    expect(joints).toEqual([
      { number: 1, x: 50, y: 50 },
      { number: 2, x: 150, y: 50 },
      { number: 3, x: 150, y: 150 },
    ]);
  });
});

describe("listUnderpassNumbers", () => {
  const cases = [
    ["斜めに交わる", ["1 4 .", "3 2 .", ". . 9"], [1]],
    ["斜めどうしが並ぶだけ", ["1 . .", "3 2 .", ". 4 9"], []],
  ] as const;

  test.each(cases)("%s盤面の、下を通る組を返すこと", (_, rows, expected) => {
    const links = createLinks(rows);

    const underpasses = [...listUnderpassNumbers(3, links)];

    expect(underpasses).toEqual(expected);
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
