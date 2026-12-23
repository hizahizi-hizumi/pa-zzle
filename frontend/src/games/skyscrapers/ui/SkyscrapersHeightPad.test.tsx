import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import type { SkyscrapersInputMode } from "@/games/skyscrapers/session/session";
import { SkyscrapersHeightPad } from "@/games/skyscrapers/ui/SkyscrapersHeightPad";

const emptyLot: SkyscrapersLotView = {
  height: null,
  memo: [],
  duplicated: false,
  visibleFromViewpoint: false,
};

afterEach(cleanup);

describe("SkyscrapersHeightPad", () => {
  const onInputHeight = vi.fn();

  function renderPad(
    selectedLot: SkyscrapersLotView | null,
    inputMode: SkyscrapersInputMode,
  ) {
    render(
      <SkyscrapersHeightPad
        size={4}
        selectedLot={selectedLot}
        inputMode={inputMode}
        disabled={selectedLot === null}
        onInputHeight={onInputHeight}
      />,
    );
  }

  function listPressedNames() {
    return screen
      .queryAllByRole("button", { pressed: true })
      .map((button) => button.getAttribute("aria-label"));
  }

  beforeEach(() => {
    onInputHeight.mockClear();
  });

  const pressedCases = [
    ["ビルの建った", { ...emptyLot, height: 3 }, "building", ["高さ3"]],
    [
      "メモに切り替えて、メモを書いた",
      { ...emptyLot, memo: [1, 4] },
      "memo",
      ["高さ1", "高さ4"],
    ],
  ] as const;

  describe.each(pressedCases)(
    "%sマスを選んだ場合",
    (_, lot, inputMode, expected) => {
      beforeEach(() => {
        renderPad(lot, inputMode);
      });

      test("そのマスに入っている高さだけを、押した状態にすること", () => {
        const names = listPressedNames();

        expect(names).toEqual(expected);
      });
    },
  );

  describe("マスを選んだ場合", () => {
    beforeEach(() => {
      renderPad(emptyLot, "building");
    });

    test("押した高さを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "高さ2" }));

      expect(onInputHeight).toHaveBeenCalledWith(2);
    });
  });

  describe("マスを選んでいない場合", () => {
    beforeEach(() => {
      renderPad(null, "building");
    });

    test("高さを押せないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "高さ2" }));

      expect(onInputHeight).not.toHaveBeenCalled();
    });
  });
});
