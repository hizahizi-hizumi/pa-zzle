import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { parseNumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { NumberSnakeNumberPad } from "@/games/number-snake/ui/NumberSnakeNumberPad";

afterEach(cleanup);

describe("NumberSnakeNumberPad", () => {
  const onSelectNumber = vi.fn();

  function renderPad(interactionDisabled: boolean) {
    render(
      <NumberSnakeNumberPad
        numbers={parseNumberSnakeNumbers(["1 . 4", ". 2 .", "9 . ."])}
        selectedNumber={5}
        interactionDisabled={interactionDisabled}
        onSelectNumber={onSelectNumber}
      />,
    );
  }

  beforeEach(() => {
    onSelectNumber.mockClear();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPad(false);
    });

    test("まだ置いていない数字だけを小さい順に並べ、選んでいる数字を示すこと", () => {
      const buttons = within(
        screen.getByRole("group", { name: "置く数字" }),
      ).getAllByRole("button");
      const pressed = screen.getAllByRole("button", { pressed: true });

      expect(buttons.map((button) => button.textContent)).toEqual([
        "3",
        "5",
        "6",
        "7",
        "8",
      ]);
      expect(pressed.map((button) => button.textContent)).toEqual(["5"]);
    });

    test("数字を押すと、その数字を選ぶことを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "7" }));

      expect(onSelectNumber).toHaveBeenCalledExactlyOnceWith(7);
    });
  });

  describe("操作を受け付けない場合", () => {
    beforeEach(() => {
      renderPad(true);
    });

    test("数字を押しても知らせないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "7" }));

      expect(onSelectNumber).not.toHaveBeenCalled();
    });
  });
});
