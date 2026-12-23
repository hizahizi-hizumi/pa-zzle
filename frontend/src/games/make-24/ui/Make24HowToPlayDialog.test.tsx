import { cleanup, render, screen, within } from "@testing-library/react";

import { MAKE_24_SCORE_MAXIMUMS } from "@/games/make-24/score";
import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";

afterEach(cleanup);

function getPanel(name: string) {
  return within(screen.getByRole("tabpanel", { name, hidden: true }));
}

describe("Make24HowToPlayDialog", () => {
  beforeEach(() => {
    render(<Make24HowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールのタブで、数の使い方・計算の順・途中の数・0で割る計算の順に言うこと", () => {
    const rules = getPanel("ルール")
      .getAllByRole("heading", { level: 3, hidden: true })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "4つの数を全部1回ずつ使って24を作ります。",
      "引き算と割り算は押す順で答えが変わります。",
      "計算の途中で数がマイナスや分数になってもかまいません。",
      "0で割る計算はできません。",
    ]);
  });

  test("操作のタブで、計算・やり直し・24にならなかったとき・キーボードの順に言うこと", () => {
    const sections = getPanel("操作")
      .getAllByRole("heading", { level: 3, hidden: true })
      .map((heading) => heading.textContent);

    expect(sections).toEqual([
      "計算の仕方",
      "やり直し",
      "24にならなかったとき",
      "キーボード",
    ]);
  });

  test("採点のタブで、評価項目と満点を示すこと", () => {
    const headings = getPanel("採点")
      .getAllByRole("heading", { level: 3, hidden: true })
      .map((heading) => heading.textContent);

    expect(headings).toEqual([`速さ ${MAKE_24_SCORE_MAXIMUMS.speed}点`]);
  });
});
