import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { PIPE_PUZZLE_SCORE_MAXIMUMS } from "@/games/pipe-puzzle/score";
import { PipePuzzleHowToPlayDialog } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "パイプパズルの遊び方" });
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

describe("PipePuzzleHowToPlayDialog", () => {
  beforeEach(() => {
    render(<PipePuzzleHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、水の流れ・完成・解き方のコツの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "隣どうしのパイプの口が向き合うと水が流れます。",
      "しずくのマスから流れる水が全部のパイプに届いたら完成です。",
      "解き方のコツ",
    ]);
  });

  test("操作のタブに、回し方・固定・やり直し・キーボードを置き、待ったを置かないこと", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const undo = within(panel).queryByText(/待った/);

    expect(headings).toEqual(["回し方", "固定", "やり直し", "キーボード"]);
    expect(undo).toBeNull();
  });

  test("採点のタブに、速さの満点だけを score.ts の値で出すこと", () => {
    const headings = listHeadings(openTab("採点"));

    expect(headings).toEqual([`速さ ${PIPE_PUZZLE_SCORE_MAXIMUMS.speed}点`]);
  });
});
