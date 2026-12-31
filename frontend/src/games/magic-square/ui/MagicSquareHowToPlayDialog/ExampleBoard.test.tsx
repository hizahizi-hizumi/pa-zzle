import { act, cleanup, render } from "@testing-library/react";
import type { ComponentProps } from "react";

import type { BoardClearAnimation } from "@/components/BoardClearAnimation";
import {
  enterMagicSquareSessionValue,
  selectMagicSquareSessionCell,
} from "@/games/magic-square/session/session";
import { ExampleBoard } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/ExampleBoard";
import { createMagicSquareExampleSession } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";

type ClearAnimationProps = ComponentProps<typeof BoardClearAnimation>;

const animationProps = vi.hoisted(() => ({
  calls: [] as ClearAnimationProps[],
}));

vi.mock("@/components/BoardClearAnimation", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/components/BoardClearAnimation")
  >()),
  BoardClearAnimation: (props: ClearAnimationProps) => {
    animationProps.calls.push(props);
    return props.children;
  },
}));

afterEach(() => {
  cleanup();
  animationProps.calls = [];
});

const wholeBoard = { row: 0, column: 0, rowCount: 4, columnCount: 4 };

const unsolved = selectMagicSquareSessionCell(
  createMagicSquareExampleSession({
    region: wholeBoard,
    rows: ["14 4 5 11", "9 2 7 16", "8 13 . 1", "3 15 10 6"],
  }),
  10,
);
const solved = enterMagicSquareSessionValue(unsolved, 12, 0);

function readClearing(): boolean | undefined {
  return animationProps.calls.at(-1)?.active;
}

describe("ExampleBoard", () => {
  test("解き終えていない盤面では、クリア演出を流さないこと", () => {
    render(
      <ExampleBoard
        session={unsolved}
        region={wholeBoard}
        selectedCellIndex={null}
      />,
    );

    expect(readClearing()).toBe(false);
  });

  describe("解き終えた盤面を描いた場合", () => {
    test("クリア演出を流し、終わったら描き直しても流し直さないこと", () => {
      const { rerender } = render(
        <ExampleBoard
          session={solved}
          region={wholeBoard}
          selectedCellIndex={null}
        />,
      );
      const clearingAtFirst = readClearing();

      act(() => animationProps.calls.at(-1)?.onComplete());
      rerender(
        <ExampleBoard
          session={{ ...solved }}
          region={wholeBoard}
          selectedCellIndex={null}
        />,
      );

      expect([clearingAtFirst, readClearing()]).toEqual([true, false]);
    });

    test("描き直しても、演出の完了を知らせる関数を替えないこと", () => {
      const { rerender } = render(
        <ExampleBoard
          session={solved}
          region={wholeBoard}
          selectedCellIndex={null}
        />,
      );
      const first = animationProps.calls.at(-1)?.onComplete;

      rerender(
        <ExampleBoard
          session={{ ...solved }}
          region={wholeBoard}
          selectedCellIndex={null}
        />,
      );

      expect(animationProps.calls.at(-1)?.onComplete).toBe(first);
    });
  });
});
