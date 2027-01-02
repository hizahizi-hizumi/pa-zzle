import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  NUMBER_PYRAMID_CORRECTION_PENALTY,
  NUMBER_PYRAMID_SCORE_MAXIMUMS,
} from "@/games/number-pyramid/score";
import { NumberPyramidHowToPlayDialog } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog";

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  const dialog = screen.getByRole("dialog", {
    name: "数字ピラミッドの遊び方",
  });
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

describe("NumberPyramidHowToPlayDialog", () => {
  beforeEach(() => {
    render(<NumberPyramidHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、足し算・いちばん下の段・自動で埋まることの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "上のマスにはすぐ下の2マスを足した数を入れます。",
      "いちばん下の段には1〜9から選んで全部違う数を入れます。",
      "いちばん下の段を全部埋めると上の空いたマスも自動で埋まります。すぐ下の2マスを足した数が入ります。",
    ]);
  });

  test("操作のタブに、入れ方・メモ・やり直し・キーボードを置くこと", () => {
    const headings = listHeadings(openTab("操作"));

    expect(headings).toEqual(["入れ方", "メモ", "やり直し", "キーボード"]);
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `速さ ${NUMBER_PYRAMID_SCORE_MAXIMUMS.speed}点`,
      `正確さ ${NUMBER_PYRAMID_SCORE_MAXIMUMS.accuracy}点`,
    ]);
    expect(panel.textContent).toContain(
      `1回 −${NUMBER_PYRAMID_CORRECTION_PENALTY}点`,
    );
  });
});
