import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";
import {
  createSkyscrapersCityView,
  listNewlyMatchedViewpoints,
  listVisibleBuildings,
} from "@/games/skyscrapers/session/city-view";

describe("createSkyscrapersCityView", () => {
  const board = parseSkyscrapersBoard("103002000000");
  const city = {
    heights: [3, 1, 2, 2, null, 2, null, null, null],
    memos: createEmptySkyscrapersCity(3).memos.with(0, [1]).with(4, [1, 3]),
  };
  const viewpoint = { side: "left", index: 1 } as const;
  const view = createSkyscrapersCityView(board, city, viewpoint);

  test("数字のある所だけを、合ったかと見ているかを添えて返すこと", () => {
    const { clues } = view;

    expect(clues).toEqual([
      {
        viewpoint: { side: "left", index: 0 },
        clue: 1,
        state: "matched",
        viewed: false,
      },
      { viewpoint, clue: 3, state: "open", viewed: true },
      {
        viewpoint: { side: "right", index: 2 },
        clue: 2,
        state: "open",
        viewed: false,
      },
    ]);
  });

  test("見ている所から見えるビルと、同じ高さが並ぶビルに印を付けること", () => {
    const { lots } = view;

    expect(
      lots.flatMap(({ visibleFromViewpoint }, index) =>
        visibleFromViewpoint ? [index] : [],
      ),
    ).toEqual([3]);
    expect(
      lots.flatMap(({ duplicated }, index) => (duplicated ? [index] : [])),
    ).toEqual([2, 3, 5]);
  });

  test("ビルのあるマスのメモは見せないこと", () => {
    const memos = [view.lots[0]?.memo, view.lots[4]?.memo];

    expect(memos).toEqual([[], [1, 3]]);
  });
});

describe("listNewlyMatchedViewpoints", () => {
  const board = parseSkyscrapersBoard("103002000000");
  const { memos } = createEmptySkyscrapersCity(3);
  const firstRowMatched = createSkyscrapersCityView(board, {
    heights: [3, 1, 2, 1, 2, null, null, null, null],
    memos,
  });

  test("全部建って数字と合った行だけを、新しく合った所として返すこと", () => {
    const after = createSkyscrapersCityView(board, {
      heights: [3, 1, 2, 1, 2, 3, null, null, null],
      memos,
    });

    const viewpoints = listNewlyMatchedViewpoints(firstRowMatched, after);

    expect(viewpoints).toEqual([{ side: "left", index: 1 }]);
  });

  const cases = [
    ["全部建ったが数字と合わない行", [3, 1, 2, 2, 1, 3, null, null, null]],
    ["前から合っている行", [3, 1, 2, 1, 2, null, null, null, null]],
  ] as const;

  test.each(cases)("%sを、新しく合った所に含めないこと", (_, heights) => {
    const after = createSkyscrapersCityView(board, { heights, memos });

    const viewpoints = listNewlyMatchedViewpoints(firstRowMatched, after);

    expect(viewpoints).toEqual([]);
  });
});

describe("listVisibleBuildings", () => {
  const view = createSkyscrapersCityView(
    parseSkyscrapersBoard("103002000000"),
    {
      heights: [2, 1, 3, null, null, null, null, null, null],
      memos: createEmptySkyscrapersCity(3).memos,
    },
  );
  const cases = [
    [
      "left",
      [
        { cellIndex: 0, distance: 0 },
        { cellIndex: 2, distance: 2 },
      ],
    ],
    ["right", [{ cellIndex: 2, distance: 0 }]],
  ] as const;

  test.each(cases)(
    "%s から見えるビルを、数字からのマスの数と一緒に手前から返すこと",
    (side, expected) => {
      const buildings = listVisibleBuildings(view, { side, index: 0 });

      expect(buildings).toEqual(expected);
    },
  );
});
