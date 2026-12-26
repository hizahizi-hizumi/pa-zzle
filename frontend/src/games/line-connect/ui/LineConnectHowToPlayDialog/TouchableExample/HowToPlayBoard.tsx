import type { CSSProperties } from "react";

import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  LineConnectBoard,
  type LineConnectTouchScrollLock,
} from "@/games/line-connect/ui/board/LineConnectBoard";
import {
  findLineConnectExampleHint,
  type LineConnectExampleCandidate,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";
import {
  getLineConnectFigureCellBoxStyle,
  getLineConnectFigureStyle,
  lineConnectFigureCellClassNames,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-size";
import { HintLayer } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/TouchableExample/HintLayer";
import type { LineConnectTouchableExample } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/use-touchable-example";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  touchable: LineConnectTouchableExample;
  candidates: readonly LineConnectExampleCandidate[];
  touchScrollLock: LineConnectTouchScrollLock;
};

const scene = getPlaySceneAttributes(lineConnectGroundDesign);

/** 丸の数字と、右下の角の手がかりの指を隠さないよう、左上の角に寄せる。手がかりの枠は、この印を囲む外側に出す。 */
const candidateMarkStyle: CSSProperties = {
  top: 0,
  left: 0,
  width: "calc(var(--line-connect-figure-cell) * 0.3)",
  height: "calc(var(--line-connect-figure-cell) * 0.3)",
};

export function HowToPlayBoard({
  touchable,
  candidates,
  touchScrollLock,
}: HowToPlayBoardProps) {
  const { example, solved } = touchable;
  const { problem, puzzleState } = example.session;
  const { board } = problem;
  const hint = findLineConnectExampleHint(example);
  // 弾いた丸に輪が広がる間は、印を重ねない。
  const shownCandidates = candidates.filter(
    ({ cell }) => cell !== touchable.blockedMarkCell,
  );
  return (
    <div
      {...scene}
      className={cn(
        "relative shrink-0",
        lineConnectFigureCellClassNames.example,
      )}
      style={{ ...scene.style, ...getLineConnectFigureStyle(board) }}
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
      {shownCandidates.map(({ cell, verdict }) => (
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
      {hint === null ? null : (
        <HintLayer
          board={board}
          hint={hint}
          framesMark={shownCandidates.some(({ cell }) => cell === hint.cell)}
        />
      )}
    </div>
  );
}
