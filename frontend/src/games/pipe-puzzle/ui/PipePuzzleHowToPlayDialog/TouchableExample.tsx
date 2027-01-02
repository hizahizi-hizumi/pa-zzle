import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { HowToPlayPressHintGesture } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import type {
  PipePuzzleOperation,
  PipePuzzleOperationKind,
} from "@/games/pipe-puzzle/play/operation";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import {
  type PipePuzzleFigureState,
  type PipePuzzleHowToPlayExample,
  pressPipePuzzleFigure,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/HowToPlayFigure";
import { ExampleInputModeToggle } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/TouchableExample/ExampleInputModeToggle";
import { usePipePuzzleSoundEffects } from "@/games/pipe-puzzle/ui/use-pipe-puzzle-sound-effects";

type TouchableExampleProps = {
  example: PipePuzzleHowToPlayExample;
  /** 全部に水が届いたかを、例の下に添える。 */
  judged?: boolean;
  showsInputModeToggle?: boolean;
  hintGesture?: HowToPlayPressHintGesture;
};

const solvedLabels = { allowed: "完成", disallowed: "未完成" };

function hasSameState(
  { boardState: left }: PipePuzzleFigureState,
  { boardState: right }: PipePuzzleFigureState,
): boolean {
  return (
    left.turns.every((turn, index) => turn === right.turns[index]) &&
    left.locks.every((locked, index) => locked === right.locks[index])
  );
}

function getPressedKind(
  { boardState: { locks } }: PipePuzzleFigureState,
  inputMode: PipePuzzleInputMode,
  cellIndex: number,
): PipePuzzleOperationKind {
  const locked = locks[cellIndex] === true;
  if (inputMode === "turn") {
    return locked ? "blocked" : "turned";
  }
  return locked ? "locked" : "unlocked";
}

/** 今の図が、手がかりのとおりに押していく途中の図と同じ間だけ、次のマスを指す。 */
function findHintCell(
  {
    figure: initialFigure,
    hintCellIndices,
    hintInputMode,
  }: PipePuzzleHowToPlayExample,
  figure: PipePuzzleFigureState,
): number | null {
  let followed = initialFigure;
  for (const hintCellIndex of hintCellIndices) {
    if (hasSameState(figure, followed)) {
      return hintCellIndex;
    }
    followed = pressPipePuzzleFigure(followed, hintCellIndex, hintInputMode);
  }
  return null;
}

export function TouchableExample({
  example,
  judged = false,
  showsInputModeToggle = false,
  hintGesture,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  const [inputMode, setInputMode] = useState<PipePuzzleInputMode>("turn");
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた図ではなく最新の図から進める。
  const latestFigureRef = useRef(figure);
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

  function pressCell(
    cellIndex: number,
    requestedMode: PipePuzzleInputMode,
  ): void {
    const next = pressPipePuzzleFigure(
      latestFigureRef.current,
      cellIndex,
      requestedMode,
    );
    latestFigureRef.current = next;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      kind: getPressedKind(next, requestedMode, cellIndex),
      cellIndex,
    });
    setFigure(next);
    report(next, inputMode);
  }

  function changeInputMode(nextInputMode: PipePuzzleInputMode): void {
    setInputMode(nextInputMode);
    report(latestFigureRef.current, nextInputMode);
  }

  const nextCellIndex = findHintCell(example, figure);
  const switchesFirst =
    showsInputModeToggle &&
    nextCellIndex !== null &&
    inputMode !== example.hintInputMode;
  const board = (
    <HowToPlayFigure
      figure={figure}
      size="example"
      operation={operation}
      hintCellIndex={switchesFirst ? null : nextCellIndex}
      hintGesture={hintGesture}
      onPressCell={(cellIndex) => pressCell(cellIndex, inputMode)}
      onToggleLock={(cellIndex) => pressCell(cellIndex, "lock")}
    />
  );

  return (
    <HowToPlayExample
      figure={
        showsInputModeToggle ? (
          <span className="flex flex-col items-center gap-5">
            {board}
            <ExampleInputModeToggle
              inputMode={inputMode}
              hintedMode={switchesFirst ? example.hintInputMode : null}
              onChange={changeInputMode}
            />
          </span>
        ) : (
          board
        )
      }
      caption={
        judged ? (
          <HowToPlayVerdict
            verdict={
              isPipePuzzleSolved(figure.board, figure.boardState.turns)
                ? "allowed"
                : "incomplete"
            }
            labels={solvedLabels}
          />
        ) : undefined
      }
    />
  );
}
