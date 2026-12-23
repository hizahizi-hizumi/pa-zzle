import { cleanup, render, screen, within } from "@testing-library/react";
import { KOTOBA_ATE_SCORE_MAXIMUMS } from "@/games/kotoba-ate/score";
import { KotobaAteHowToPlayDialog } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog";

afterEach(cleanup);

describe("KotobaAteHowToPlayDialog", () => {
  beforeEach(() => {
    render(<KotobaAteHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("答えに1つだけの文字を2つ入れた例で、片方にだけ色を付けること", () => {
    const [example] = screen.getAllByRole("figure", {
      name: "答えの「う」は1つだけ",
    });
    const kana = within(example!)
      .getAllByRole("img", { name: /う、/ })
      .map((flap) => flap.getAttribute("aria-label"));

    expect(kana).toEqual([
      expect.stringContaining("う、入っていない"),
      expect.stringContaining("う、場所も合っている"),
    ]);
  });

  test("採点の項目に満点を添えること", () => {
    const headings = [
      `効率 ${KOTOBA_ATE_SCORE_MAXIMUMS.efficiency}点`,
      `速さ ${KOTOBA_ATE_SCORE_MAXIMUMS.speed}点`,
    ].map((name) => screen.queryByRole("heading", { name, hidden: true }));

    expect(headings.every((heading) => heading !== null)).toBe(true);
  });
});
