import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { PipePuzzleOperation } from "@/games/pipe-puzzle/play/operation";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import {
  type PipePuzzleFigureState,
  type PipePuzzleHowToPlayExample,
  pressPipePuzzleFigure,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/HowToPlayFigure";
import { usePipePuzzleSoundEffects } from "@/games/pipe-puzzle/ui/use-pipe-puzzle-sound-effects";

type TouchableExampleProps = {
  example: PipePuzzleHowToPlayExample;
  /** 全部に水が届いたかを、例の下に添える。 */
  judged?: boolean;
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
  { inputMode }: PipePuzzleHowToPlayExample,
  cellIndex: number,
): PipePuzzleOperation["kind"] {
  if (inputMode === "turn") {
    return "turned";
  }
  return locks[cellIndex] ? "locked" : "unlocked";
}

/** 今の図が、手がかりのとおりに押していく途中の図と同じ間だけ、次のマスを指す。 */
function findHintCell(
  {
    figure: initialFigure,
    hintCellIndices,
    inputMode,
  }: PipePuzzleHowToPlayExample,
  figure: PipePuzzleFigureState,
): number | null {
  let followed = initialFigure;
  for (const hintCellIndex of hintCellIndices) {
    if (hasSameState(figure, followed)) {
      return hintCellIndex;
    }
    followed = pressPipePuzzleFigure(followed, hintCellIndex, inputMode);
  }
  return null;
}

export function TouchableExample({
  example,
  judged = false,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた図ではなく最新の図から進める。
  const latestFigureRef = useRef(figure);
  const [operation, setOperation] = useState<PipePuzzleOperation | null>(null);
  const operationIdRef = useRef(0);
  // 例は解き終える問題ではないので、全部に水が届いてもクリア音を鳴らさない。
  usePipePuzzleSoundEffects(operation, "playing");
  const reportChange = useReportHowToPlayExampleChange();

  function handlePressCell(cellIndex: number): void {
    const next = pressPipePuzzleFigure(
      latestFigureRef.current,
      cellIndex,
      example.inputMode,
    );
    latestFigureRef.current = next;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      kind: getPressedKind(next, example, cellIndex),
      cellIndex,
    });
    setFigure(next);
    reportChange(!hasSameState(next, example.figure));
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
          hintCellIndex={findHintCell(example, figure)}
          onPressCell={handlePressCell}
        />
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
