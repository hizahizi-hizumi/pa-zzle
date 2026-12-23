import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { Make24Selection } from "@/games/make-24/play/selection";
import {
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";

afterEach(cleanup);

const initialCards = createMake24Cards([2, 5, 7, 10]);

function combineFirstTwo(): Make24Cards {
  const result = combineMake24Cards(initialCards, {
    firstIndex: 0,
    operator: "divide",
    secondIndex: 1,
  });
  return result.status === "combined" ? result.cards : [];
}

describe("Make24Board", () => {
  const onPressCard = vi.fn();
  const onPressOperator = vi.fn();

  function renderBoard(
    cards: Make24Cards,
    selection: Make24Selection | null,
    interactionDisabled = false,
  ) {
    render(
      <Make24Board
        cards={cards}
        selection={selection}
        operation={null}
        completed={interactionDisabled}
        interactionDisabled={interactionDisabled}
        onPressCard={onPressCard}
        onPressOperator={onPressOperator}
      />,
    );
  }

  function getButton(name: string): HTMLButtonElement {
    return within(
      screen.getByRole("group", { name: "メイク24盤面" }),
    ).getByRole<HTMLButtonElement>("button", { name });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("何も選んでいない場合", () => {
    beforeEach(() => {
      renderBoard(initialCards, null);
    });

    test("札を押すと、その場所を知らせること", () => {
      fireEvent.click(getButton("7"));

      expect(onPressCard).toHaveBeenCalledExactlyOnceWith(2);
    });

    test("記号を押せないこと", () => {
      const { disabled } = getButton("足す");

      expect(disabled).toBe(true);
    });
  });

  describe("分数の札と記号を選んでいる場合", () => {
    beforeEach(() => {
      renderBoard(combineFirstTwo(), { cardIndex: 1, operator: "multiply" });
    });

    test("選んだ札と記号だけを選んだ姿にすること", () => {
      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));

      expect(pressed).toEqual(["5分の2、2÷5", "掛ける"]);
    });

    test("できた札に、そこまでの式を見せること", () => {
      const expression = within(getButton("5分の2、2÷5")).getByText("2÷5");

      expect(expression).toBeTruthy();
    });

    test("別の記号を押すと、その記号を知らせること", () => {
      fireEvent.click(getButton("引く"));

      expect(onPressOperator).toHaveBeenCalledExactlyOnceWith("subtract");
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderBoard(initialCards, null, true);
    });

    test("札を押しても知らせないこと", () => {
      fireEvent.click(getButton("7"));

      expect(onPressCard).not.toHaveBeenCalled();
    });
  });
});
