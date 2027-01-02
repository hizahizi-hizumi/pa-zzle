import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY,
  PEG_SOLITAIRE_SCORE_MAXIMUMS,
} from "@/games/peg-solitaire/score";
import { PegSolitaireHowToPlayDialog } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog";

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  const dialog = screen.getByRole("dialog", { name: "ペグソリティアの遊び方" });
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

describe("PegSolitaireHowToPlayDialog", () => {
  beforeEach(() => {
    render(<PegSolitaireHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、跳び方・解き方のコツの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "ペグは隣のペグを縦か横に跳び越えて2つ先の空いた穴へ跳べます。",
      "解き方のコツ",
    ]);
  });

  test("操作のタブに、跳ばし方・やり直し・行き詰まりの知らせ・キーボードを置くこと", () => {
    const headings = listHeadings(openTab("操作"));

    expect(headings).toEqual([
      "跳ばし方",
      "やり直し",
      "どのペグも跳べない",
      "キーボード",
    ]);
  });

  test("待ったのボタンと、どのペグも跳べないと知らせた盤の図を、押せなくすること", () => {
    const panel = openTab("操作");
    const notice = within(panel).getByRole("status");
    const undoButtons = within(panel).getAllByLabelText("待った");

    const figures = [notice, ...undoButtons];
    const stuckPegs = [
      ...notice.closest("[inert]")!.querySelectorAll("button"),
    ].filter((button) => button.getAttribute("aria-label")?.endsWith("ペグ"));

    expect(undoButtons).toHaveLength(2);
    expect(notice.textContent).toBe("どのペグも跳べない");
    expect(
      stuckPegs.map((button) => button.getAttribute("aria-label")),
    ).toEqual(["1行1列 ペグ", "1行5列 ペグ"]);
    expect(figures.map((figure) => figure.closest("[inert]"))).not.toContain(
      null,
    );
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `安定性 ${PEG_SOLITAIRE_SCORE_MAXIMUMS.stability}点`,
      `速さ ${PEG_SOLITAIRE_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      `1手 −${PEG_SOLITAIRE_RETRACTED_JUMP_PENALTY}点`,
    );
  });
});
