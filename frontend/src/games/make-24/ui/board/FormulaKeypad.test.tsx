import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import { emptyMake24Formula } from "@/games/make-24/puzzle/formula";
import { FormulaKeypad } from "@/games/make-24/ui/board/FormulaKeypad";
import { showFormulaRefusal } from "@/games/make-24/ui/board/formula-refusal";

vi.mock("@/games/make-24/ui/board/formula-refusal", () => ({
  showFormulaRefusal: vi.fn(),
}));

function createKeypad(operation: Make24FormulaOperation | null) {
  return (
    <FormulaKeypad
      numbers={[1, 11, 11, 13]}
      formula={emptyMake24Formula}
      pendingDigits={null}
      operation={operation}
      cleared={false}
      interactionDisabled={false}
      onInput={vi.fn()}
    />
  );
}

afterEach(() => {
  cleanup();
  vi.mocked(showFormulaRefusal).mockClear();
});

describe("FormulaKeypad", () => {
  let rerender: ReturnType<typeof render>["rerender"];

  beforeEach(() => {
    ({ rerender } = render(createKeypad(null)));
  });

  test("押した字が断られると、押したボタンで反応を返すこと", () => {
    const button = screen.getByRole("button", { name: "割る" });
    fireEvent.click(button);
    rerender(createKeypad({ id: 1, type: "refused" }));

    const refused = vi.mocked(showFormulaRefusal).mock.calls;

    expect(refused).toEqual([[button, "key"]]);
  });

  test("キーで打った字が断られても、ボタンでは反応を返さないこと", () => {
    rerender(createKeypad({ id: 1, type: "refused" }));

    const refused = vi.mocked(showFormulaRefusal).mock.calls;

    expect(refused).toEqual([]);
  });
});
