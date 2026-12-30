import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  LIGHTS_OFF_EXTRA_MOVE_PENALTY,
  LIGHTS_OFF_SCORE_MAXIMUMS,
} from "@/games/lights-off/score";
import { LightsOffHowToPlayDialog } from "@/games/lights-off/ui/LightsOffHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "ライツアウトの遊び方" });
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

describe("LightsOffHowToPlayDialog", () => {
  beforeEach(() => {
    render(<LightsOffHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、明かりの変わり方・完成・解き方のコツの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "マスを押すとそのマスと上下左右の明かりが点いたり消えたりします。",
      "明かりが全部消えたら完成です。",
      "解き方のコツ",
    ]);
  });

  test("完成のルールの例を押すと、判定が途中から完成に替わること", () => {
    const panel = openTab("ルール");
    const [example] = within(panel).getAllByRole("figure", { name: "途中" });
    fireEvent.click(
      within(example as HTMLElement).getByRole("button", {
        name: "2行2列 点灯",
      }),
    );

    const solved = within(panel).queryAllByRole("figure", { name: "完成" });

    expect(solved).toHaveLength(1);
  });

  test("操作のタブに、押し方・やり直し・キーボードを置き、待ったを置かないこと", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const undo = within(panel).queryByText(/待った/);

    expect(headings).toEqual(["押し方", "やり直し", "キーボード"]);
    expect(undo).toBeNull();
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `正確さ ${LIGHTS_OFF_SCORE_MAXIMUMS.accuracy}点`,
      `速さ ${LIGHTS_OFF_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      `1手多いごとに${LIGHTS_OFF_EXTRA_MOVE_PENALTY}点下がります。`,
    );
  });
});
