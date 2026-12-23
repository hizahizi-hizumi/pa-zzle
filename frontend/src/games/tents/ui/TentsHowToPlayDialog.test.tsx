import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  TENTS_REMOVED_TENT_PENALTY,
  TENTS_SCORE_MAXIMUMS,
} from "@/games/tents/score";
import { TentsHowToPlayDialog } from "@/games/tents/ui/TentsHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "テントと木の遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

describe("TentsHowToPlayDialog", () => {
  beforeEach(() => {
    render(<TentsHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ゴールの盤面を、1つだけ描くこと", () => {
    const goals = within(getDialog()).getAllByRole("img", {
      name: "ゴールの盤面",
    });

    expect(goals).toHaveLength(1);
  });

  test("ルールのタブで、木とテントの組・くっつけないこと・外の数字の順に言うこと", () => {
    const panel = within(getDialog()).getByRole("tabpanel", {
      name: "ルール",
    });

    const rules = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "どの木にも上下左右のどこかにその木のテントを1つ張ります。",
      "テントどうしは斜めにもくっつけません。",
      "外の数字はその行や列に張るテントの数です。",
    ]);
  });

  test("操作のタブを、張り方・やり直し・キーボードのまとまりに分けること", () => {
    const panel = openTab("操作");

    const titles = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(titles).toEqual(["張り方", "やり直し", "キーボード"]);
  });

  test("採点のタブで、満点と減点を score.ts の値から示すこと", () => {
    const panel = openTab("採点");

    const text = panel.textContent ?? "";

    expect(text).toContain(`${TENTS_SCORE_MAXIMUMS.accuracy}点`);
    expect(text).toContain(`${TENTS_SCORE_MAXIMUMS.speed}点`);
    expect(text).toContain(`1個 −${TENTS_REMOVED_TENT_PENALTY}点`);
  });
});
