import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES,
  ROPE_UNTANGLE_SCORE_MAXIMUMS,
} from "@/games/rope-untangle/score";
import { RopeUntangleHowToPlayDialog } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog";

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  const dialog = screen.getByRole("dialog", { name: "ロープほどきの遊び方" });
  fireEvent.mouseDown(within(dialog).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(dialog).getByRole("tabpanel", { name });
}

function listHeadings(panel: HTMLElement): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("RopeUntangleHowToPlayDialog", () => {
  beforeEach(() => {
    render(<RopeUntangleHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、動かせる条件・完成・上のレベルに出るものの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "上にほかのロープが乗っているロープは動かせません。動かしたロープはいちばん上に乗ります。",
      "どのロープも重ならなくなったら完成です。",
      "レベル4と5の問題に出るもの",
    ]);
  });

  test("操作のタブに、動かし方・やり直し・キーボードを置くこと", () => {
    const headings = listHeadings(openTab("操作"));

    expect(headings).toEqual(["動かし方", "やり直し", "キーボード"]);
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `効率 ${ROPE_UNTANGLE_SCORE_MAXIMUMS.efficiency}点`,
      `速さ ${ROPE_UNTANGLE_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      `最短より${ROPE_UNTANGLE_HALF_SCORE_EXTRA_MOVES}手多いと半分になります。`,
    );
  });
});
