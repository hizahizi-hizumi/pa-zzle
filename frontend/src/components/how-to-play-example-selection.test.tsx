import { cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import {
  createHowToPlayExampleSelections,
  type HowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
  useHowToPlayExampleSelection,
} from "@/components/how-to-play-example-selection";

afterEach(cleanup);

describe("createHowToPlayExampleSelections", () => {
  describe("選んでいる例が無い場合", () => {
    const selections = createHowToPlayExampleSelections();

    test("cancelAll が、解いた例が無いことを返すこと", () => {
      const cancelled = selections.cancelAll();

      expect(cancelled).toBe(false);
    });
  });

  describe("選んでいる例を加えた場合", () => {
    let selections: HowToPlayExampleSelections;
    const cancel = vi.fn<() => void>();
    let remove: () => void;

    beforeEach(() => {
      cancel.mockClear();
      selections = createHowToPlayExampleSelections();
      remove = selections.add({ current: cancel });
    });

    test("cancelAll が、例の選びを解き、解いた例があることを返すこと", () => {
      const cancelled = selections.cancelAll();

      expect(cancelled).toBe(true);
      expect(cancel).toHaveBeenCalledOnce();
    });

    describe("外した場合", () => {
      beforeEach(() => {
        remove();
      });

      test("cancelAll が、例の選びを解かず、解いた例が無いことを返すこと", () => {
        const cancelled = selections.cancelAll();

        expect(cancelled).toBe(false);
        expect(cancel).not.toHaveBeenCalled();
      });
    });
  });
});

describe("useHowToPlayExampleSelection", () => {
  let selections: HowToPlayExampleSelections;
  const onCancelSelection = vi.fn<() => void>();
  let rerender: (props: { selected: boolean }) => void;

  function wrapper({ children }: { children: ReactNode }) {
    return (
      <HowToPlayExampleSelectionsContext value={selections}>
        {children}
      </HowToPlayExampleSelectionsContext>
    );
  }

  beforeEach(() => {
    onCancelSelection.mockClear();
    selections = createHowToPlayExampleSelections();
    ({ rerender } = renderHook<void, { selected: boolean }>(
      ({ selected }) =>
        useHowToPlayExampleSelection(selected, onCancelSelection),
      { wrapper, initialProps: { selected: true } },
    ));
  });

  test("選んでいる間は、遊び方の層が選びを解けること", () => {
    const cancelled = selections.cancelAll();

    expect(cancelled).toBe(true);
    expect(onCancelSelection).toHaveBeenCalledOnce();
  });

  test("選ぶのをやめると、遊び方の層から外れること", () => {
    rerender({ selected: false });

    const cancelled = selections.cancelAll();

    expect(cancelled).toBe(false);
    expect(onCancelSelection).not.toHaveBeenCalled();
  });
});
