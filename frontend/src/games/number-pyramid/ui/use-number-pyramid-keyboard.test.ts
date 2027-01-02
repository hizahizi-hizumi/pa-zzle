import { renderHook } from "@testing-library/react";

import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import { useNumberPyramidKeyboard } from "@/games/number-pyramid/ui/use-number-pyramid-keyboard";

const clues = parseNumberPyramidBoard([".", ". ."]);

afterEach(() => {
  document.body.replaceChildren();
});

describe("useNumberPyramidKeyboard", () => {
  /** `focusedName` にフォーカスを置いて 0 番のマスを選んだ後、待ったのように、選ぶマスだけを 1 番に替える。 */
  function changeSelection(focusedName: string) {
    const area = document.createElement("main");
    area.innerHTML =
      '<button data-pyramid-cell="0">0</button><button data-pyramid-cell="1">1</button><button>待った</button>';
    document.body.append(area);
    const { rerender } = renderHook(
      ({ selectedCellIndex }) =>
        useNumberPyramidKeyboard({
          areaRef: { current: area },
          enabled: true,
          clues,
          selectedCellIndex,
          onSelectCell: vi.fn(),
          onCommand: vi.fn(),
        }),
      { initialProps: { selectedCellIndex: 0 } },
    );
    Array.from(area.querySelectorAll("button"))
      .find(({ textContent }) => textContent === focusedName)
      ?.focus();
    rerender({ selectedCellIndex: 1 });
  }

  test.each([
    ["マスにあれば、選んだマスへ移す", "0", "1"],
    ["ボタンにあれば、動かさない", "待った", "待った"],
  ])(
    "選ぶマスが替わったとき、フォーカスが%sこと",
    (_, focusedName, expected) => {
      changeSelection(focusedName);

      const focused = document.activeElement?.textContent;

      expect(focused).toBe(expected);
    },
  );
});
