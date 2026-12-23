import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  SKYSCRAPERS_RETRACTION_PENALTY,
  SKYSCRAPERS_SCORE_MAXIMUMS,
} from "@/games/skyscrapers/score";
import { SkyscrapersHowToPlayDialog } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog";

afterEach(cleanup);

function getPanel(name: string): HTMLElement {
  return within(
    screen.getByRole("dialog", { name: "ビルディングパズルの遊び方" }),
  ).getByRole("tabpanel", { name });
}

function openTab(name: string): void {
  fireEvent.mouseDown(screen.getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
}

describe("SkyscrapersHowToPlayDialog", () => {
  beforeEach(() => {
    render(<SkyscrapersHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールのタブで、外の数字の意味と同じ高さを並べないことを、できる形とできない形の例を添えて言うこと", () => {
    const panel = getPanel("ルール");

    const headings = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    const figures = [
      "2棟見える",
      "3棟見える",
      "全部違う高さ",
      "同じ高さが並ぶ",
    ];

    expect(headings).toEqual([
      "外の数字はそこから見えるビルの数です。",
      "どの行にもどの列にも同じ高さのビルは1つずつです。",
    ]);
    expect(
      figures
        .map((name) => within(panel).queryAllByRole("figure", { name }))
        .map((found) => found.length),
    ).toEqual([1, 1, 1, 1]);
  });

  test("操作のタブを、建て方・やり直し・キーボードのまとまりに分けること", () => {
    openTab("操作");

    const headings = within(getPanel("操作"))
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(headings).toEqual(["建て方", "やり直し", "キーボード"]);
  });

  test("採点のタブで、満点と減点を score.ts の値から示すこと", () => {
    openTab("採点");

    const text = getPanel("採点").textContent;

    expect(text).toContain(`${SKYSCRAPERS_SCORE_MAXIMUMS.speed}点`);
    expect(text).toContain(`${SKYSCRAPERS_SCORE_MAXIMUMS.accuracy}点`);
    expect(text).toContain(`1棟 −${SKYSCRAPERS_RETRACTION_PENALTY}点`);
  });
});
