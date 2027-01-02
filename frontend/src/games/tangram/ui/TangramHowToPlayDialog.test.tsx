import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { TANGRAM_SCORE_MAXIMUMS } from "@/games/tangram/score";
import { TangramHowToPlayDialog } from "@/games/tangram/ui/TangramHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "タングラムの遊び方" });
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

describe("TangramHowToPlayDialog", () => {
  beforeEach(() => {
    render(<TangramHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ゴールの盤面を1つだけ描くこと", () => {
    const goals = within(getDialog()).getAllByRole("img", {
      name: "ゴールの盤面",
    });

    expect(goals).toHaveLength(1);
  });

  test("ルールのタブで、完成・置ける所の順に言うこと", () => {
    const rules = listHeadings(
      within(getDialog()).getByRole("tabpanel", { name: "ルール" }),
    );

    expect(rules).toEqual([
      "7枚のピースを全部使って影をすき間なく埋めると完成です。",
      "影の中にピースを置けます。",
      "ほかのピースに重ならない所にピースを置けます。",
    ]);
  });

  test("操作のタブを、動かし方・やり直し・キーボードに分けること", () => {
    const titles = listHeadings(openTab("操作"));

    expect(titles).toEqual(["ピースの動かし方", "やり直し", "キーボード"]);
  });

  test("採点のタブで、満点を score.ts の値から示すこと", () => {
    const panel = openTab("採点");

    expect(panel.textContent).toContain(`${TANGRAM_SCORE_MAXIMUMS.speed}点`);
  });
});
