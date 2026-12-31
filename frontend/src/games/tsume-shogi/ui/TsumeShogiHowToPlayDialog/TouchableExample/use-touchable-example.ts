import { useEffect, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type {
  TsumeShogiOperation,
  TsumeShogiOperationType,
} from "@/games/tsume-shogi/play/tsume-shogi-operation";
import { TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import { findTsumeShogiLastMove } from "@/games/tsume-shogi/ui/board/piece-move-timing";
import {
  createTsumeShogiExampleBoard,
  hasTsumeShogiExampleChanged,
  performTsumeShogiExampleAction,
  replyTsumeShogiExampleDefender,
  type TsumeShogiExampleAction,
  type TsumeShogiExampleBoard,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/example-board";
import type { TsumeShogiHowToPlayExample } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-boards";
import { useTsumeShogiSoundEffects } from "@/games/tsume-shogi/ui/use-tsume-shogi-sound-effects";

type TsumeShogiTouchableExample = {
  board: TsumeShogiExampleBoard;
  perform: (action: TsumeShogiExampleAction) => void;
};

/** 例は初期描画で作り、親が初期状態に戻すときは再マウントする。 */
export function useTouchableExample(
  example: TsumeShogiHowToPlayExample,
): TsumeShogiTouchableExample {
  const [board, setBoard] = useState(() =>
    createTsumeShogiExampleBoard(example),
  );
  const [operation, setOperation] = useState<TsumeShogiOperation | null>(null);
  const operationIdRef = useRef(0);
  const boardRef = useRef(board);
  boardRef.current = board;
  const reportChange = useReportHowToPlayExampleChange();
  const { session } = board;

  useTsumeShogiSoundEffects(
    operation,
    session.status === "cleared" ? "clearing" : "playing",
    findTsumeShogiLastMove(session),
  );

  function announce(type: TsumeShogiOperationType | null) {
    if (type === null) {
      return;
    }
    operationIdRef.current += 1;
    setOperation({ id: operationIdRef.current, type });
  }

  const turnAwaitingReply = session.defenderReplyPending
    ? session.turns.at(-1)
    : undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: 応手を待つ手が変わったときだけ、間を置き直す
  useEffect(() => {
    if (!turnAwaitingReply) {
      return;
    }
    const timer = window.setTimeout(() => {
      const replied = replyTsumeShogiExampleDefender(boardRef.current);
      setBoard(replied.board);
      announce(replied.operation);
    }, TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [turnAwaitingReply]);

  function perform(action: TsumeShogiExampleAction) {
    const performed = performTsumeShogiExampleAction(board, action);
    if (performed.board === board) {
      return;
    }
    setBoard(performed.board);
    announce(performed.operation);
    reportChange(hasTsumeShogiExampleChanged(performed.board, example));
  }

  // 最初から駒を選んで見せる例は、触れる前の選びを図の一部として扱い、触れる前の Esc では遊び方を閉じる。
  useHowToPlayExampleSelection(
    (session.selection !== null || session.promotionChoice !== null) &&
      hasTsumeShogiExampleChanged(board, example),
    () => perform({ type: "cancel" }),
  );

  return { board, perform };
}
