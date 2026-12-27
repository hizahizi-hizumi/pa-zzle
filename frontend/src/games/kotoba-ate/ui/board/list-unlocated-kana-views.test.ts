import { listUnlocatedKanaViews } from "@/games/kotoba-ate/ui/board/list-unlocated-kana-views";

describe("listUnlocatedKanaViews", () => {
  test("同じ文字が2つあるとき、今の言葉に置いた数だけを使ったことにすること", () => {
    const views = listUnlocatedKanaViews(
      ["か", "み", "か"],
      ["か", null, "さ", null],
    );

    expect(
      views.map(({ kana, placedInCurrentWord }) => [kana, placedInCurrentWord]),
    ).toEqual([
      ["か", true],
      ["み", false],
      ["か", false],
    ]);
    expect(new Set(views.map(({ id }) => id)).size).toBe(3);
  });
});
