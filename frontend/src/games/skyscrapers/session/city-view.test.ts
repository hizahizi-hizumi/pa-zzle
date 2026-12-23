import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";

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
