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

  test("ルールを、明かりの入れ替わり・完成・マスの無い所・解き方のコツの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "マスを押すとそのマスと上下左右の明かりが入れ替わります。",
      "明かりが全部消えたら完成です。",
      "隣にマスの無い所があるときは残りのマスだけが入れ替わります。",
      "解き方のコツ",
    ]);
  });

  test("完成のルールの例を押すと、判定が未完成から完成に替わること", () => {
    const panel = openTab("ルール");
    const example = within(panel).getByRole("figure", { name: "未完成" });
    fireEvent.click(
      within(example).getByRole("button", { name: "2行2列 点灯" }),
    );

    const solved = within(panel).queryAllByRole("figure", { name: "完成" });

    expect(solved).toHaveLength(2);
  });

  describe("例に触った場合", () => {
    const cases = [
      ["ルール", "5マスが変わる", ["2行2列"], "5マスが変わった"],
      ["ルール", "5マスが変わる", ["1行1列"], "3マスが変わった"],
      ["ルール", "重なった2マスは元に戻る", ["2行2列"], "まだ重なっていない"],
      [
        "ルール",
        "重なった2マスは元に戻る",
        ["2行2列", "2行3列"],
        "重なった2マスは元に戻った",
      ],
      [
        "操作",
        "印のマス 02マスで消える",
        ["1行1列"],
        "印のマス 12マスで消える",
      ],
    ] as const;

    test.each(cases)(
      "%sのタブの「%s」の例で%sを押すと、添えた言葉が今の盤面の「%s」に替わること",
      (tab, caption, positions, expected) => {
        const panel = openTab(tab);
        const [example] = within(panel)
          .getAllByRole("figure")
          .filter(
            (figure) =>
              figure.querySelector("figcaption")?.textContent === caption,
          );
        for (const position of positions) {
          fireEvent.click(
            within(example as HTMLElement).getByRole("button", {
              name: new RegExp(`^${position} `),
            }),
          );
        }

        const shown = example?.querySelector("figcaption")?.textContent;

        expect(shown).toBe(expected);
      },
    );
  });

  test("操作のタブに、押し方・画面の上の数・やり直し・キーボードを置き、待ったを置かないこと", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const undo = within(panel).queryByText(/待った/);

    expect(headings).toEqual([
      "押し方",
      "画面の上の数",
      "やり直し",
      "キーボード",
    ]);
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
