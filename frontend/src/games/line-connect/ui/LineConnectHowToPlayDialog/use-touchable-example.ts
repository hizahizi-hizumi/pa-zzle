import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import type { BoardTraceStep } from "@/games/board-finger-trace";
import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import { LINE_CONNECT_BLOCKED_MARK_MS } from "@/games/line-connect/ui/board/animate-notice";
import { moveLineConnectCellFocus } from "@/games/line-connect/ui/board/focus-cell";
import {
  createLineConnectExampleBoard,
  isLineConnectExampleChanged,
  type LineConnectExampleBoard,
  type LineConnectExampleOperation,
  operateLineConnectExample,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";
import type { LineConnectHowToPlayExample } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { useLineConnectSoundEffects } from "@/games/line-connect/ui/use-line-connect-sound-effects";

export type LineConnectTouchableExample = {
  example: LineConnectExampleBoard;
  notice: LineConnectPlayNotice | null;
  /** 弾いた輪が広がっている丸。 */
  blockedMarkCell: number | null;
  solved: boolean;
  clearing: boolean;
  beginStroke: (cell: number) => void;
  traceStroke: (steps: readonly BoardTraceStep[]) => void;
  endStroke: () => void;
  cancelStroke: () => void;
  releaseSelection: () => void;
  completeClearAnimation: () => void;
  handleKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
};

export function useTouchableExample(
  definition: LineConnectHowToPlayExample,
): LineConnectTouchableExample {
  const [example, setExample] = useState(() =>
    createLineConnectExampleBoard(definition),
  );
  // 1回のなぞりで指が何マスも移ると、描き直しを待たずに続けて操作を受ける。次の操作を今の姿へ当てるため、姿を同時に持つ。
  const exampleRef = useRef(example);
  const [notice, setNotice] = useState<LineConnectPlayNotice | null>(null);
  const [expiredNoticeId, setExpiredNoticeId] = useState<number | null>(null);
  const operationIdRef = useRef(0);
  const [clearAnimationDone, setClearAnimationDone] = useState(
    () => example.session.status === "cleared",
  );
  const reportChange = useReportHowToPlayExampleChange();
  const solved = example.session.status === "cleared";

  // 例は解き終える問題ではないので、クリア音は鳴らさない。
  useLineConnectSoundEffects(notice, "playing", definition.board.pairs.length);

  function operate(operation: LineConnectExampleOperation): void {
    const current = exampleRef.current;
    const next = operateLineConnectExample(current, operation);
    if (next === current) {
      return;
    }
    exampleRef.current = next;
    setExample(next);
    if (next.lastNotice !== null && next.lastNotice !== current.lastNotice) {
      operationIdRef.current += 1;
      setNotice({ id: operationIdRef.current, ...next.lastNotice });
    }
    reportChange(isLineConnectExampleChanged(next));
  }

  useEffect(() => {
    if (notice?.change !== "blocked") {
      return;
    }
    const timer = window.setTimeout(
      () => setExpiredNoticeId(notice.id),
      LINE_CONNECT_BLOCKED_MARK_MS,
    );
    return () => window.clearTimeout(timer);
  }, [notice]);

  const completeClearAnimation = useCallback(() => {
    setClearAnimationDone(true);
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>): void {
    const direction = findArrowKeyDirection(event.key);
    if (
      solved ||
      direction === null ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    if (example.session.puzzleState.selectedCell === null) {
      moveLineConnectCellFocus(
        event.currentTarget,
        definition.board,
        direction,
      );
    } else {
      operate({ kind: "move", direction });
    }
  }

  return {
    example,
    notice,
    blockedMarkCell:
      notice?.change === "blocked" && notice.id !== expiredNoticeId
        ? notice.cell
        : null,
    solved,
    clearing: solved && !clearAnimationDone,
    beginStroke: (cell) => operate({ kind: "begin", cell }),
    traceStroke: (steps) => operate({ kind: "trace", steps }),
    endStroke: () => operate({ kind: "end" }),
    cancelStroke: () => operate({ kind: "cancel" }),
    releaseSelection: () => operate({ kind: "release" }),
    completeClearAnimation,
    handleKeyDown,
  };
}
