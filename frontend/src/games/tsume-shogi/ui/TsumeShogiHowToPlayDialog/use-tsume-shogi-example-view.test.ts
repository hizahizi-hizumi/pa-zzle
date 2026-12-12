import {
  cleanup,
  type RenderHookResult,
  renderHook,
} from "@testing-library/react";

import type { TsumeShogiSession } from "@/games/tsume-shogi/session/session";
import {
  createTsumeShogiExampleBoard,
  performTsumeShogiExampleAction,
  replyTsumeShogiExampleDefender,
  type TsumeShogiExampleAction,
  type TsumeShogiExampleBoard,
  type TsumeShogiExampleView,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/example-board";
import { checkRuleExample } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-boards";
import { useTsumeShogiExampleView } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/use-tsume-shogi-example-view";

function performAll(
  board: TsumeShogiExampleBoard,
  actions: readonly TsumeShogiExampleAction[],
): TsumeShogiExampleBoard {
  return actions.reduce(
    (current, action) => performTsumeShogiExampleAction(current, action).board,
    board,
  );
}

function pressSquare(file: number, rank: number): TsumeShogiExampleAction {
  return { type: "square", square: { file, rank } };
}

afterEach(() => {
  cleanup();
});

describe("useTsumeShogiExampleView", () => {
  describe("王手を指して玉方が応じた後の場合", () => {
    // 選んである3三の金を2二へ指し（▲2二金）、玉が1三へ逃げた（△1三玉）後。
    const replied = replyTsumeShogiExampleDefender(
      performAll(createTsumeShogiExampleBoard(checkRuleExample), [
        pressSquare(2, 2),
      ]),
    ).board;
    const selected = performAll(replied, [pressSquare(2, 2)]);
    const moved = performAll(replied, [pressSquare(2, 2), pressSquare(2, 3)]);
    let hook: RenderHookResult<
      TsumeShogiExampleView,
      { session: TsumeShogiSession }
    >;
    let viewBefore: TsumeShogiExampleView;

    beforeEach(() => {
      hook = renderHook(({ session }) => useTsumeShogiExampleView(session), {
        initialProps: { session: replied.session },
      });
      viewBefore = hook.result.current;
    });

    test("駒を選んでも、盤の着地の動きを始め直さないよう、同じ見せる手を渡し続けること", () => {
      hook.rerender({ session: selected.session });
      const view = hook.result.current;

      expect(view).not.toBe(viewBefore);
      expect(view.shownMoves).toBe(viewBefore.shownMoves);
    });

    test("次の手を指すと、見せる手を替えること", () => {
      hook.rerender({ session: moved.session });
      const view = hook.result.current;

      expect(view.shownMoves).not.toBe(viewBefore.shownMoves);
      expect(view.shownMoves.at(-1)?.move.to).toEqual({ file: 2, rank: 3 });
    });
  });
});
