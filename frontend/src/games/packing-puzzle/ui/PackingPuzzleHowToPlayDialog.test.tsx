import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { PACKING_PUZZLE_SCORE_MAXIMUMS } from "@/games/packing-puzzle/score";
import { PackingPuzzleHowToPlayDialog } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "詰め込みパズルの遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

function listHeadings(panel: HTMLElement): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("PackingPuzzleHowToPlayDialog", () => {
  beforeEach(() => {
    render(<PackingPuzzleHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ゴールの盤面を1つだけ描くこと", () => {
    const goals = within(getDialog()).getAllByRole("img", {
      name: "ゴールの盤面",
    });

    expect(goals).toHaveLength(1);
  });

  test("ルールのタブで、完成・置ける所・回し方の順に言うこと", () => {
    const rules = listHeadings(
      within(getDialog()).getByRole("tabpanel", { name: "ルール" }),
    );

    expect(rules).toEqual([
      "全部のピースが枠にすき間なく入ると完成です。",
      "ピースを置けるのは白い所だけです。",
      "ピースは90度ずつ回せますが裏返せません。",
    ]);
  });

  test("操作のタブを、動かし方とやり直しに分けること", () => {
    const titles = listHeadings(openTab("操作"));

    expect(titles).toEqual(["ピースの動かし方", "やり直し"]);
  });

  test("採点のタブで、満点を score.ts の値から示すこと", () => {
    const panel = openTab("採点");

    expect(panel.textContent).toContain(
      `${PACKING_PUZZLE_SCORE_MAXIMUMS.speed}点`,
    );
  });
});
