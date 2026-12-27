import {
  emptySolitaireFoundations,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  getSolitaireBoardGeometry,
  getSolitaireFixedBoardGeometry,
  getSolitairePileSlotIndex,
  getSolitairePileTopPosition,
  getSolitaireSlotLeft,
} from "@/games/solitaire/ui/board/board-geometry";

const slotPitch = 50 + 3;
const cardHeight = (50 * 66) / 47;
const columnOffset = (50 * 34) / 47;
const shortColumns = [1, 2, 3, 4, 5, 6, 7];

describe("getSolitaireBoardGeometry", () => {
  describe("393px 幅で縦に余裕のある盤面の場合", () => {
    const input = {
      width: 393,
      height: 900,
      columnLengths: shortColumns,
    };

    test("左右 11px・列の間 3px を除いた幅を7列で分けた札の幅にすること", () => {
      const geometry = getSolitaireBoardGeometry(input);

      expect(geometry).toMatchObject({
        cardWidth: 50,
        cardHeight,
        contentWidth: 368,
      });
    });

    test("どの列も札の高さの34/66ずつずらすこと", () => {
      const { columnOffsets } = getSolitaireBoardGeometry(input);

      expect(new Set(columnOffsets)).toEqual(new Set([columnOffset]));
    });

    test("上の段の札の下に 16px 空けて列を置くこと", () => {
      const { columnTop } = getSolitaireBoardGeometry(input);

      expect(columnTop).toBeCloseTo(cardHeight + 16);
    });
  });

  describe("盤面の下を空ける場合", () => {
    const input = {
      width: 393,
      height: 420,
      columnLengths: [2, 7],
      reservedBottomHeight: 71,
    };

    test("札の大きさを変えずに、入りきらない列だけを詰めること", () => {
      const { cardWidth, columnTop, columnOffsets } =
        getSolitaireBoardGeometry(input);
      const lastCardBottom =
        columnTop + 6 * (columnOffsets[1] ?? 0) + cardHeight;

      expect(cardWidth).toBe(50);
      expect(columnOffsets[0]).toBe(columnOffset);
      expect(lastCardBottom).toBeLessThanOrEqual(
        input.height - input.reservedBottomHeight,
      );
    });
  });

  describe("縦に余裕の無い盤面に長い列がある場合", () => {
    const input = {
      width: 393,
      height: 400,
      columnLengths: [19, 2, 3, 4, 5, 6, 7],
    };

    test("入りきらない長い列だけ、ずらし幅を詰めて列の高さに収めること", () => {
      const { columnOffsets, columnHeight, cardHeight } =
        getSolitaireBoardGeometry(input);
      const [longOffset, ...shortOffsets] = columnOffsets;

      expect(longOffset! * 18 + cardHeight).toBeCloseTo(columnHeight);
      expect(new Set(shortOffsets)).toEqual(new Set([columnOffset]));
    });
  });

  describe("縦に広い画面の場合", () => {
    const input = {
      width: 1200,
      height: 700,
      columnLengths: [13, 2, 3, 4, 5, 6, 7],
    };

    test("13枚の列のずらし幅が札の高さの0.3倍を下回らない大きさまでに、札を抑えること", () => {
      const { cardWidth, cardHeight, columnOffsets } =
        getSolitaireBoardGeometry(input);

      expect(columnOffsets[0]).toBeGreaterThanOrEqual(cardHeight * 0.3);
      expect(cardWidth).toBeLessThan((1200 - 22 - 18) / 7);
    });

    test("札を大きく保つため、上の段の札と列の間を 16px より詰めること", () => {
      const { columnTop, cardHeight } = getSolitaireBoardGeometry(input);

      expect(columnTop - cardHeight).toBeGreaterThanOrEqual(6);
      expect(columnTop - cardHeight).toBeLessThan(16);
    });
  });
});

describe("getSolitaireSlotLeft", () => {
  const input = {
    width: 393,
    height: 900,
    columnLengths: shortColumns,
  };

  test("7列の格子の左から数えた札の左端を返すこと", () => {
    const geometry = getSolitaireBoardGeometry(input);
    const lefts = [0, 3, 6].map((slot) => getSolitaireSlotLeft(geometry, slot));

    expect(lefts).toEqual([0, slotPitch * 3, slotPitch * 6]);
  });
});

describe("getSolitairePileSlotIndex", () => {
  describe("プレイ画面の盤面の場合", () => {
    const geometry = getSolitaireBoardGeometry({
      width: 393,
      height: 900,
      columnLengths: shortColumns,
    });
    const cases = [
      ["山札", { pile: "stock" }, 1],
      ["捨て札", { pile: "waste" }, 2],
      ["♠ の組札", { pile: "foundation", suit: "spades" }, 3],
      ["♣ の組札", { pile: "foundation", suit: "clubs" }, 6],
      ["列5", { pile: "column", columnIndex: 4 }, 4],
    ] as const;

    test.each(cases)("%sを格子の %i 番目に置くこと", (_, pile, expected) => {
      const slotIndex = getSolitairePileSlotIndex(geometry, pile);

      expect(slotIndex).toBe(expected);
    });
  });

  describe("並べる山を選んだ盤面の場合", () => {
    const geometry = getSolitaireFixedBoardGeometry({
      layout: {
        topRow: [{ pile: "foundation", suit: "hearts" }],
        columns: [3, 5],
      },
      cardWidth: 47,
      columnCardCapacity: 3,
    });
    const cases = [
      ["♥ の組札", { pile: "foundation", suit: "hearts" }, 0],
      ["列4", { pile: "column", columnIndex: 3 }, 0],
      ["列6", { pile: "column", columnIndex: 5 }, 1],
      ["並べない列", { pile: "column", columnIndex: 0 }, -1],
      ["並べない組札", { pile: "foundation", suit: "spades" }, -1],
    ] as const;

    test.each(cases)(
      "%sを、並べた順の格子の %i 番目に置くこと",
      (_, pile, expected) => {
        const slotIndex = getSolitairePileSlotIndex(geometry, pile);

        expect(slotIndex).toBe(expected);
      },
    );
  });
});

describe("getSolitaireFixedBoardGeometry", () => {
  test("並べる山の数の幅と、決めた枚数を詰めずに重ねる列の高さを取ること", () => {
    const { contentWidth, columnTop, columnHeight, columnOffsets } =
      getSolitaireFixedBoardGeometry({
        layout: {
          topRow: [{ pile: "foundation", suit: "hearts" }],
          columns: [3, 5],
        },
        cardWidth: 47,
        columnCardCapacity: 3,
      });

    expect({ contentWidth, columnTop }).toEqual({
      contentWidth: 47 * 2 + 3,
      columnTop: 82,
    });
    expect(columnHeight).toBeCloseTo(66 + 2 * 34);
    expect(new Set(columnOffsets)).toEqual(new Set([34]));
  });
});

describe("getSolitairePileTopPosition", () => {
  const geometryInput = {
    width: 393,
    height: 900,
    columnLengths: [3, 0, 1, 1, 1, 1, 1],
  };
  const state: SolitaireState = {
    columns: [[0, 1, 2], [], [3], [4], [5], [6], [7]],
    stock: [],
    waste: [],
    foundations: emptySolitaireFoundations,
  };
  const cases = [
    [
      "3枚の列は一番手前の札",
      { pile: "column", columnIndex: 0 },
      0,
      cardHeight + 16 + 2 * columnOffset,
    ],
    [
      "空いた列は札を置く跡",
      { pile: "column", columnIndex: 1 },
      slotPitch,
      cardHeight + 16,
    ],
    ["捨て札は上の段の3番目", { pile: "waste" }, slotPitch * 2, 0],
    [
      "♥ の組札は上の段の5番目",
      { pile: "foundation", suit: "hearts" },
      slotPitch * 4,
      0,
    ],
  ] as const;

  test.each(cases)("%sの位置を返すこと", (_, pile, left, top) => {
    const position = getSolitairePileTopPosition(
      getSolitaireBoardGeometry(geometryInput),
      state,
      pile,
    );

    expect(position.left).toBe(left);
    expect(position.top).toBeCloseTo(top);
  });
});
