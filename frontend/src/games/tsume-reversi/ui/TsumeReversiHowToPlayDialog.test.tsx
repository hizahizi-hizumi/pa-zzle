import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  countTsumeReversiWrongMovesToZeroAccuracy,
  TSUME_REVERSI_SCORE_MAXIMUMS,
  TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO,
  TSUME_REVERSI_WRONG_MOVE_PENALTY,
} from "@/games/tsume-reversi/score";
import { TsumeReversiHowToPlayDialog } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "詰めリバーシの遊び方" });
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

describe("TsumeReversiHowToPlayDialog", () => {
  beforeEach(() => {
    render(<TsumeReversiHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、はさみ方・完成・白の番・白の休み・黒の休み・コツの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      expect.stringContaining("はさめるマスに黒を置けます。"),
      expect.stringContaining("全部黒になれば完成です。"),
      expect.stringContaining("次は白の番です。"),
      expect.stringContaining("白は休みです。"),
      expect.stringContaining("黒が休みです。"),
      "解き方のコツ",
    ]);
  });

  test("操作のタブに、置き方・やり直し・どちらも置けないときを置き、置けない盤は押せない図にすること", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const surrounded = Array.from(
      panel.querySelectorAll("[data-remaining-stone]"),
    );

    expect(headings).toEqual([
      "置き方",
      "やり直し",
      "どちらも置けないとき",
      "キーボード",
    ]);
    expect(surrounded).toHaveLength(3);
    expect(surrounded.every((stone) => stone.closest("[inert]"))).toBe(true);
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `正確さ ${TSUME_REVERSI_SCORE_MAXIMUMS.accuracy}点`,
      `速さ ${TSUME_REVERSI_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      `はずれの手${countTsumeReversiWrongMovesToZeroAccuracy()}回で0点です。`,
    );
    expect(panel.textContent).toContain(
      `1回 −${TSUME_REVERSI_WRONG_MOVE_PENALTY}点`,
    );
    expect(panel.textContent).toContain(
      `基準時間の${TSUME_REVERSI_SPEED_ZERO_SCORE_RATIO}倍で0点です。`,
    );
  });
});
