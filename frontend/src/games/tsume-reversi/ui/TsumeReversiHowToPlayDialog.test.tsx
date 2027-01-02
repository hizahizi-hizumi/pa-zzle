import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  TSUME_REVERSI_SCORE_MAXIMUMS,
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

  test("ルールを、はさみ方と完成・白の打ち返しと休みの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "黒と黒で白をはさめるマスに置くとはさんだ白が黒に変わります。白が無くなれば完成です。",
      "黒を置くと白が打ち返します。打てる所が無いほうは休みになります。",
    ]);
  });

  test("操作のタブに、待ったとやり直しとキーボードを置くこと", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const undo = within(panel).getByText(/「待った」で/);

    expect(headings).toEqual(["やり直し", "キーボード"]);
    expect(undo).toBeTruthy();
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `正確さ ${TSUME_REVERSI_SCORE_MAXIMUMS.accuracy}点`,
      `速さ ${TSUME_REVERSI_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      `はずれの手1回ごとに${TSUME_REVERSI_WRONG_MOVE_PENALTY}点下がります。`,
    );
  });
});
