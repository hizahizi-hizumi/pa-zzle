import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  MATCHSTICK_MISSED_PLACEMENT_PENALTY,
  MATCHSTICK_SCORE_MAXIMUMS,
} from "@/games/matchstick/score";
import { MatchstickHowToPlayDialog } from "@/games/matchstick/ui/MatchstickHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "マッチ棒パズルの遊び方" });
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

describe("MatchstickHowToPlayDialog", () => {
  beforeEach(() => {
    render(<MatchstickHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、字の変わり方・完成・認める数字の形の順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "棒を動かすと別の数字や記号に変わります。",
      "決められた本数を動かして正しい式になったら完成です。",
      "少し形の違う6・9・7・1も同じ数字として認めます。",
    ]);
  });

  test("完成のルールの例で棒を押すと、置き場所が出ること", () => {
    const example = within(openTab("ルール")).getByRole("figure", {
      name: "途中",
    });
    fireEvent.click(
      within(example).getByRole("button", { name: "2文字目 縦の棒" }),
    );

    const place = within(example).queryByRole("button", {
      name: "2文字目 下の横の置き場所",
    });

    expect(place).not.toBeNull();
  });

  test("操作のタブに、動かし方・やり直し・キーボードを置き、待ったを置かないこと", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const undo = within(panel).queryByText(/待った/);

    expect(headings).toEqual(["動かし方", "やり直し", "キーボード"]);
    expect(undo).toBeNull();
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `正確さ ${MATCHSTICK_SCORE_MAXIMUMS.accuracy}点`,
      `速さ ${MATCHSTICK_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      `ミス1回ごとに${MATCHSTICK_MISSED_PLACEMENT_PENALTY}点下がります。`,
    );
  });
});
