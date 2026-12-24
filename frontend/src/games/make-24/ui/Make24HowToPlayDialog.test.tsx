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

  test("ルールのタブで、数の使い方・計算の順・かっこ・途中の数・0で割る計算の順に言うこと", () => {
    const rules = getPanel("ルール")
      .getAllByRole("heading", { level: 3, hidden: true })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "4つの数を全部1回ずつ使って24を作ります。",
      "掛け算・割り算を足し算・引き算より先に計算します。",
      "かっこで囲んだ所を先に計算します。",
      "途中の計算の答えはマイナスや分数でもかまいません。",
      "0で割ると答えが出ません。",
    ]);
  });

  test("操作のタブで、式の書き方・24にならなかったとき・やり直し・キーボードの順に言うこと", () => {
    const sections = getPanel("操作")
      .getAllByRole("heading", { level: 3, hidden: true })
      .map((heading) => heading.textContent);

    expect(sections).toEqual([
      "式の書き方",
      "24にならなかったとき",
      "やり直し",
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
