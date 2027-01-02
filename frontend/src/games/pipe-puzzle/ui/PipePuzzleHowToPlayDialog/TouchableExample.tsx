import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayInputToggleExample } from "@/components/HowToPlayInputToggleExample";
import type { HowToPlayPressHintGesture } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import {
  getPipePuzzlePressKind,
  type PipePuzzleOperation,
} from "@/games/pipe-puzzle/play/operation";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import {
  hasPipePuzzleShapeFlaw,
  type PipePuzzleShapeFlaw,
} from "@/games/pipe-puzzle/puzzle/shape-flaws";
import { PipePuzzleClearAnimation } from "@/games/pipe-puzzle/ui/board/clear/PipePuzzleClearAnimation";
import {
  type PipePuzzleExamplePress,
  type PipePuzzleFigureState,
  type PipePuzzleHowToPlayExample,
  pressPipePuzzleFigure,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/HowToPlayFigure";
import { PipePuzzleInputModeToggle } from "@/games/pipe-puzzle/ui/PipePuzzleInputModeToggle";
import { pipePuzzleGroundDesign } from "@/games/pipe-puzzle/ui/pipe-puzzle-ground-design";
import { usePipePuzzleSoundEffects } from "@/games/pipe-puzzle/ui/use-pipe-puzzle-sound-effects";

type TouchableExampleProps = {
  example: PipePuzzleHowToPlayExample;
  /** 例の下に判定を添えるか。 */
  judged?: boolean;
  /** 例が見せる、当てはまらない形。どの例でも見る形より先に言う。 */
  shownFlaw?: PipePuzzleShapeFlaw;
  showsInputModeToggle?: boolean;
  hintGesture?: HowToPlayPressHintGesture;
};

const flawLabels = {
  outside: "外を向いている",
  unanswered: "隣の口と向き合っていない",
  "facing-ends": "ほかとつながらない",
  loop: "輪になっている",
} as const satisfies Record<PipePuzzleShapeFlaw, string>;

/** 同じ形を、ある例では ✕、別の例では途中と言わないよう、どの例でも見る形。 */
const commonFlaws = [
  "outside",
  "facing-ends",
  "loop",
] as const satisfies readonly PipePuzzleShapeFlaw[];

function hasSameState(
  { boardState: left }: PipePuzzleFigureState,
  { boardState: right }: PipePuzzleFigureState,
): boolean {
  return (
    left.turns.every((turn, index) => turn === right.turns[index]) &&
    left.locks.every((locked, index) => locked === right.locks[index])
  );
}

function ignoreFlowEnd() {}

/** 手がかりから外れた後に、手がかりのとおりに押していく途中と同じ図に戻ったら、そこから続ける。 */
function findFollowedCount(
  { figure: initialFigure, hintedPresses }: PipePuzzleHowToPlayExample,
  figure: PipePuzzleFigureState,
): number | null {
  let followed = initialFigure;
  for (const [count, press] of hintedPresses.entries()) {
    if (hasSameState(figure, followed)) {
      return count;
    }
    followed = pressPipePuzzleFigure(followed, press);
  }
  return null;
}

export function TouchableExample({
  example,
  judged = false,
  shownFlaw,
  showsInputModeToggle = false,
  hintGesture,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  /** 手がかりのとおりに押した数。外れている間は `null`。 */
  const [followedCount, setFollowedCount] = useState<number | null>(0);
  const [inputMode, setInputMode] = useState<PipePuzzleInputMode>("turn");
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた図ではなく最新の図から進める。
  const latestFigureRef = useRef(figure);
  const latestFollowedCountRef = useRef(followedCount);
  const [operation, setOperation] = useState<PipePuzzleOperation | null>(null);
  const operationIdRef = useRef(0);
  // 例は解き終える問題ではないので、全部に水が届いてもクリア音を鳴らさない。
  usePipePuzzleSoundEffects(operation, "playing");
  const reportChange = useReportHowToPlayExampleChange();

  function report(
    nextFigure: PipePuzzleFigureState,
    nextInputMode: PipePuzzleInputMode,
  ): void {
    reportChange(
      nextInputMode !== "turn" || !hasSameState(nextFigure, example.figure),
    );
  }

  function pressCell(press: PipePuzzleExamplePress): void {
    const { cellIndex, inputMode: requestedMode } = press;
    const next = pressPipePuzzleFigure(latestFigureRef.current, press);
    const followed = latestFollowedCountRef.current;
    const hinted = followed === null ? null : example.hintedPresses[followed];
    const followsHint =
      followed !== null &&
      hinted?.cellIndex === cellIndex &&
      hinted.inputMode === requestedMode &&
      followed + 1 < example.hintedPresses.length;
    // 最後まで押した後に始めの図へ戻る例では、手がかりを始めから出し直す。
    const nextFollowedCount = followsHint
      ? followed + 1
      : findFollowedCount(example, next);
    latestFigureRef.current = next;
    latestFollowedCountRef.current = nextFollowedCount;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      kind: getPipePuzzlePressKind(
        requestedMode,
        next.boardState.locks[cellIndex] === true,
      ),
      cellIndex,
    });
    setFigure(next);
    setFollowedCount(nextFollowedCount);
    report(next, inputMode);
  }

  function changeInputMode(nextInputMode: PipePuzzleInputMode): void {
    setInputMode(nextInputMode);
    report(latestFigureRef.current, nextInputMode);
  }

  const solved = isPipePuzzleSolved(figure.board, figure.boardState.turns);
  const flaw = [shownFlaw, ...commonFlaws].find(
    (candidate) =>
      candidate !== undefined &&
      hasPipePuzzleShapeFlaw(figure.board, figure.boardState.turns, candidate),
  );
  const nextPress =
    followedCount === null ? undefined : example.hintedPresses[followedCount];
  const switchesFirst =
    showsInputModeToggle &&
    nextPress !== undefined &&
    inputMode !== nextPress.inputMode;
  const board = (
    <HowToPlayFigure
      figure={figure}
      size="example"
      operation={operation}
      solved={solved}
      hintCellIndex={switchesFirst ? null : (nextPress?.cellIndex ?? null)}
      hintGesture={hintGesture}
      onPressCell={(cellIndex) => pressCell({ cellIndex, inputMode })}
      onToggleLock={(cellIndex) => pressCell({ cellIndex, inputMode: "lock" })}
      renderAroundBoard={(shownBoard) => (
        <PipePuzzleClearAnimation
          solved={solved}
          clearing={solved}
          board={figure.board}
          turns={figure.boardState.turns}
          onComplete={ignoreFlowEnd}
        >
          {shownBoard}
        </PipePuzzleClearAnimation>
      )}
    />
  );

  if (showsInputModeToggle) {
    return (
      <HowToPlayInputToggleExample
        groundDesign={pipePuzzleGroundDesign}
        board={board}
        togglePressHintShown={switchesFirst}
        togglePressHintPlacement={{
          frame: "outside",
          outline: "slightly-rounded",
          pointer: "inside-corner",
        }}
        toggleWidth="wide"
        renderToggle={(pressHint) => (
          <PipePuzzleInputModeToggle
            inputMode={inputMode}
            disabled={false}
            onChange={changeInputMode}
            renderOverlay={(mode) =>
              mode === nextPress?.inputMode ? pressHint : null
            }
          />
        )}
      />
    );
  }

  return (
    <HowToPlayExample
      figure={board}
      caption={
        judged ? (
          <HowToPlayVerdict
            verdict={
              solved
                ? "allowed"
                : flaw === undefined
                  ? "incomplete"
                  : "disallowed"
            }
            labels={{
              allowed: "完成",
              disallowed: flawLabels[flaw ?? shownFlaw ?? "outside"],
            }}
          />
        ) : undefined
      }
    />
  );
}
