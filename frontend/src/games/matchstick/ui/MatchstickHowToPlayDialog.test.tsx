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
  const onClose = vi.fn<() => void>();

  beforeEach(() => {
    onClose.mockClear();
    render(<MatchstickHowToPlayDialog open onClose={onClose} />);
  });

  test("例で棒を持っているときの Esc は、棒を放すだけで、遊び方を閉じないこと", () => {
    const panel = openTab("操作");
    fireEvent.click(
      within(panel).getAllByRole("button", { name: "3文字目 右下の棒" })[0]!,
    );
    const held = within(panel).queryAllByRole("button", {
      name: /持っている棒$/,
    });
    fireEvent.keyDown(document.body, { key: "Escape" });

    const heldAfter = within(panel).queryAllByRole("button", {
      name: /持っている棒$/,
    });

    expect(held).toHaveLength(1);
    expect(heldAfter).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("ルールを、完成・記号の変わり方・数字の形・完成しない式の順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "決められた本数の棒を動かして正しい式にします。",
      "棒を動かして数字だけでなく「＋」「−」「＝」も変えられます。",
      "棒を下の図の形に並べて数字を作ります。",
      "計算が合っていても「＝」が2つある式と0から始まる2けたの数がある式は完成しません。",
    ]);
  });

  test("数字の形の一覧を、押せない図にすること", () => {
    const shapes = within(openTab("ルール")).getByRole("img", {
      name: "0から9までのふつうの形",
    });

    const touchable = [...shapes.querySelectorAll("button")].filter(
      (button) => button.closest("[inert]") === null,
    );

    expect(touchable).toEqual([]);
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
      `1回 −${MATCHSTICK_MISSED_PLACEMENT_PENALTY}点`,
    );
  });
});
