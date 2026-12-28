import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  LIGHTS_OFF_EXTRA_MARK_PENALTY,
  LIGHTS_OFF_REMOVED_MARK_PENALTY,
  LIGHTS_OFF_SCORE_MAXIMUMS,
} from "@/games/lights-off/score";
import { LightsOffHowToPlayDialog } from "@/games/lights-off/ui/LightsOffHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "消灯パズルの遊び方" });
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

  test("ルールを、明かりの入れ替わり・穴・完成の順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "マスを押すとそのマスと上下左右の明かりが入れ替わります。",
      "マスの抜けた所は押せません。隣を押しても変わりません。",
      "明かりが全部消えたら完成です。",
    ]);
  });

  test("完成のルールの例を押すと、判定が未完成から完成に替わること", () => {
    const panel = openTab("ルール");
    const example = within(panel).getByRole("figure", { name: "未完成" });
    fireEvent.click(
      within(example).getByRole("button", { name: "2行1列 点灯" }),
    );

    const solved = within(panel).queryByRole("figure", { name: "完成" });

    expect(solved).not.toBeNull();
  });

  test("操作のタブに、押し方・やり直し・キーボードを置き、待ったを置かないこと", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const undo = within(panel).queryByText(/待った/);

    expect(headings).toEqual(["マスの押し方", "やり直し", "キーボード"]);
    expect(undo).toBeNull();
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);
    const deductions = [
      LIGHTS_OFF_REMOVED_MARK_PENALTY,
      LIGHTS_OFF_EXTRA_MARK_PENALTY,
    ].map(
      (points) => within(panel).queryAllByText(`1個 −${points}点`).length > 0,
    );

    expect(headings).toEqual([
      `正確さ ${LIGHTS_OFF_SCORE_MAXIMUMS.accuracy}点`,
      `速さ ${LIGHTS_OFF_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(deductions).toEqual([true, true]);
  });
});
