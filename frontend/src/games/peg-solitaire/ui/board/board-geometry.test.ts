import { findPegSolitaireHole } from "@/games/peg-solitaire/puzzle/board";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import {
  findLandingHole,
  findTouchedHole,
  getCarriedPegCenter,
  getHoleCenter,
  PEG_DIAMETER,
} from "@/games/peg-solitaire/ui/board/board-geometry";

function getHole(row: number, column: number): number {
  return findPegSolitaireHole(pegSolitaireCrossBoard, { row, column })!;
}

describe("findTouchedHole", () => {
  const cases = [
    ["穴の真ん中では、その穴", { x: 3.5, y: 3.5 }, getHole(3, 3)],
    ["四角の端では、その穴", { x: 3.02, y: 3.98 }, getHole(3, 3)],
    [
      "盤の左の外では、いちばん近い左端の穴",
      { x: -0.3, y: 2.6 },
      getHole(2, 0),
    ],
    [
      "十字の角の、穴の無い所では、いちばん近い穴",
      { x: 1.8, y: 1.3 },
      getHole(1, 2),
    ],
    ["1間隔より離れた角では、どの穴でもない", { x: 0.4, y: 0.4 }, null],
  ] as const;

  test.each(cases)("%sとみなすこと", (_, point, expected) => {
    const holeIndex = findTouchedHole(pegSolitaireCrossBoard, point);

    expect(holeIndex).toBe(expected);
  });
});

describe("findLandingHole", () => {
  const above = getHole(1, 3);
  const right = getHole(3, 5);
  const landings = [above, right];
  const origin = getHoleCenter({ row: 3, column: 3 });
  const aboveCenter = getHoleCenter({ row: 1, column: 3 });
  const cases = [
    ["指が跳び先に届けば、その穴", { x: 3.5, y: 2.2 }, origin, above],
    ["浮いたペグが跳び先に届けば、その穴", origin, { x: 3.5, y: 0.8 }, above],
    [
      "両方が別の跳び先に届けば、近い方の穴",
      { x: 5.4, y: 3.5 },
      { x: 3.5, y: 2.1 },
      right,
    ],
    ["0.75間隔より遠ければ、どの穴でもない", { x: 3.5, y: 2.3 }, origin, null],
  ] as const;

  test.each(cases)("%sに入れること", (_, pointer, peg, expected) => {
    const holeIndex = findLandingHole(
      pegSolitaireCrossBoard,
      landings,
      pointer,
      peg,
    );

    expect(holeIndex).toBe(expected);
  });

  test("跳べない穴は、真上で離しても跳び先にしないこと", () => {
    const holeIndex = findLandingHole(
      pegSolitaireCrossBoard,
      [right],
      aboveCenter,
      aboveCenter,
    );

    expect(holeIndex).toBeNull();
  });
});

describe("getCarriedPegCenter", () => {
  test("指では、ペグの下の端を指の30px上に浮かせること", () => {
    const center = getCarriedPegCenter(
      { x: 3, y: 3 },
      { lifted: true, intervalPx: 50 },
    );

    expect(center.x).toBe(3);
    expect(center.y + PEG_DIAMETER / 2).toBeCloseTo(3 - 30 / 50);
  });

  test("マウスでは、浮かせないこと", () => {
    const center = getCarriedPegCenter(
      { x: 3, y: 3 },
      { lifted: false, intervalPx: 50 },
    );

    expect(center).toEqual({ x: 3, y: 3 });
  });
});
