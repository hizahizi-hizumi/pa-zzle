import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type {
  Make24Operation,
  Make24Selection,
} from "@/games/make-24/play/press";
import {
  createMake24Card,
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import { combineMake24Cards } from "@/games/make-24/puzzle/transitions";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
});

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
        completed={false}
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

    test("矢印キーで、隣の札へフォーカスを移すこと", () => {
      const first = getButton("2");
      first.focus();
      fireEvent.keyDown(first, { key: "ArrowRight" });

      expect(document.activeElement).toBe(getButton("5"));
    });

    test("盤面の外のフォーカスからは、キーを受け付けないこと", () => {
      fireEvent.keyDown(document.body, { key: "+" });

      expect(onPressOperator).not.toHaveBeenCalled();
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

  describe("24以外の1枚を作った直後の場合", () => {
    const wrongCards = [null, createMake24Card(23), null, null];
    const operation = {
      id: 1,
      type: "combined",
      firstIndex: 0,
      secondIndex: 1,
      firstCard: createMake24Card(11),
      secondCard: createMake24Card(12),
    } as const satisfies Make24Operation;
    const mergedAnimations: { cancel: () => void }[] = [];

    function createBoard(cards: Make24Cards, current: Make24Operation | null) {
      return (
        <Make24Board
          cards={cards}
          selection={null}
          operation={current}
          completed={false}
          interactionDisabled={false}
          onPressCard={onPressCard}
          onPressOperator={onPressOperator}
        />
      );
    }

    test("待ったで戻すと、できた札の動きを止めること", () => {
      Element.prototype.animate = vi.fn(function animate(this: Element) {
        const animation = { cancel: vi.fn() };
        if (this.closest("button")) {
          mergedAnimations.push(animation);
        }
        return animation as unknown as Animation;
      });
      const { rerender } = render(createBoard(initialCards, null));
      rerender(createBoard(wrongCards, operation));

      rerender(createBoard(initialCards, null));

      expect(mergedAnimations.length).toBeGreaterThan(0);
      for (const { cancel } of mergedAnimations) {
        expect(cancel).toHaveBeenCalledOnce();
      }
    });
  });
});
