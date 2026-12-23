import { cleanup, render, screen, within } from "@testing-library/react";

import { listRemainingMake24Cards } from "@/games/make-24/puzzle/cards";
import {
  isLastMake24CardLeft,
  isMake24Solved,
} from "@/games/make-24/puzzle/rules";
import { MAKE_24_SCORE_MAXIMUMS } from "@/games/make-24/score";
import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";
import { stuckFigureCards } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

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
      "引き算と割り算は押した順に計算します。",
      "途中の数はマイナスや分数になってもかまいません。",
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

  test("24にならなかったときの図は、本番の判定で24でない1つが残った盤面と、光った待ったを、押せない図で見せること", () => {
    const figure = getPanel("操作").getByRole("img", {
      name: "36だけが残り「待った」が光っている盤面",
      hidden: true,
    });
    const names = Array.from(
      figure.querySelectorAll("[data-key-target^=card]"),
      (card) => card.getAttribute("aria-label"),
    );

    expect(isLastMake24CardLeft(stuckFigureCards)).toBe(true);
    expect(isMake24Solved(stuckFigureCards)).toBe(false);
    expect(names).toHaveLength(
      listRemainingMake24Cards(stuckFigureCards).length,
    );
    expect(names).toEqual(["36、5×6+2×3"]);
    expect(figure.querySelector("[data-only-way-forward]")).not.toBeNull();
    expect(figure.closest("[inert]")).not.toBeNull();
  });

  test("採点のタブで、評価項目と満点を示すこと", () => {
    const headings = getPanel("採点")
      .getAllByRole("heading", { level: 3, hidden: true })
      .map((heading) => heading.textContent);

    expect(headings).toEqual([`速さ ${MAKE_24_SCORE_MAXIMUMS.speed}点`]);
  });
});
