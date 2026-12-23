import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import {
  LineConnectBoard,
  type LineConnectTouchScrollLock,
} from "@/games/line-connect/ui/board/LineConnectBoard";
import {
  findLineConnectExampleHintCell,
  type LineConnectExampleCandidate,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";
import {
  getLineConnectFigureCellBoxStyle,
  getLineConnectFigureStyle,
  lineConnectFigureCellClassNames,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-size";
import type { LineConnectTouchableExample } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  touchable: LineConnectTouchableExample;
  candidates: readonly LineConnectExampleCandidate[];
  touchScrollLock: LineConnectTouchScrollLock;
};

/** 丸の数字と、右下の角の手がかりの指を隠さないよう、左上の角に寄せる。 */
const candidateMarkStyle: CSSProperties = {
  top: "calc(var(--line-connect-figure-cell) * -0.02)",
  left: "calc(var(--line-connect-figure-cell) * -0.02)",
  width: "calc(var(--line-connect-figure-cell) * 0.32)",
  height: "calc(var(--line-connect-figure-cell) * 0.32)",
};

export function HowToPlayBoard({
  touchable,
  candidates,
  touchScrollLock,
}: HowToPlayBoardProps) {
  const { example, solved } = touchable;
  const { problem, puzzleState } = example.session;
  const { board } = problem;
  const hintedCell = findLineConnectExampleHintCell(example);
  return (
    <div
      className={cn(
        "relative shrink-0",
        lineConnectFigureCellClassNames.example,
      )}
      style={getLineConnectFigureStyle(board)}
      onKeyDown={touchable.handleKeyDown}
    >
      <LineConnectBoard
        board={board}
        drawing={puzzleState}
        notice={touchable.notice}
        solved={solved}
        clearing={touchable.clearing}
        interactionDisabled={solved}
        touchScrollLock={touchScrollLock}
        onBeginStroke={touchable.beginStroke}
        onTraceStroke={touchable.traceStroke}
        onEndStroke={touchable.endStroke}
        onCancelStroke={touchable.cancelStroke}
        onReleaseSelection={touchable.releaseSelection}
        onClearAnimationComplete={touchable.completeClearAnimation}
      />
      {candidates.map(({ cell, verdict }) => (
        <span
          key={cell}
          aria-hidden="true"
          data-candidate-cell={cell}
          data-candidate-verdict={verdict}
          className="pointer-events-none absolute"
          style={getLineConnectFigureCellBoxStyle(board, cell)}
        >
          <span className="absolute flex" style={candidateMarkStyle}>
            <HowToPlayVerdictMark verdict={verdict} placement="board-tag" />
          </span>
        </span>
      ))}
      {hintedCell === null ? null : (
        <span
          aria-hidden="true"
          data-hinted-cell={hintedCell}
          className="pointer-events-none absolute"
          style={getLineConnectFigureCellBoxStyle(board, hintedCell)}
        >
          <HowToPlayPressHint
            frame="edge"
            outline="slightly-rounded"
            pointer="outside-corner"
            // 布は、テーマによらず明るい。
            ground="light"
          />
        </span>
      )}
    </div>
  );
}
