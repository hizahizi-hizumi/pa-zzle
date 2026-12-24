import { cleanup, render } from "@testing-library/react";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { CurrentWord } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/CurrentWord";
import type { KotobaAteWordSlotView } from "@/games/kotoba-ate/ui/board/word-slot-view";

const slotViews: readonly KotobaAteWordSlotView[] = [
  {
    content: { type: "placed", kana: "か", coveredKana: null },
    receivesNextKana: false,
  },
  { content: { type: "known", kana: "ん" }, receivesNextKana: false },
  { content: { type: "empty" }, receivesNextKana: true },
  { content: { type: "known", kana: "く" }, receivesNextKana: false },
];

function createTypedOperation(
  id: number,
  passedIndexes: readonly number[],
): KotobaAteOperation {
  return { id, type: "typed", passedIndexes };
}

function createWord(operation: KotobaAteOperation) {
  return (
    <CurrentWord
      slotViews={slotViews}
      disabled={false}
      operation={operation}
      onPressSlot={vi.fn()}
    />
  );
}

describe("CurrentWord", () => {
  const changedKana: (string | null)[] = [];
  let rerender: ReturnType<typeof render>["rerender"];

  beforeEach(() => {
    changedKana.length = 0;
    Element.prototype.animate = function animate(this: Element) {
      changedKana.push(this.textContent);
      return {} as Animation;
    };
    ({ rerender } = render(createWord(createTypedOperation(1, []))));
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  test("打って通り過ぎた文字だけの色を変えて見せること", () => {
    rerender(createWord(createTypedOperation(2, [1])));

    expect(changedKana).toEqual(["ん"]);
  });

  test("文字を置いただけでは、残った文字の色を変えないこと", () => {
    rerender(createWord(createTypedOperation(2, [])));

    expect(changedKana).toEqual([]);
  });
});
