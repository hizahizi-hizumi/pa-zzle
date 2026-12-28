import { type ReactNode, useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import {
  type LightsOffFigureState,
  type LightsOffHowToPlayExample,
  pressLightsOffFigure,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/HowToPlayFigure";
import { useLightsOffSoundEffects } from "@/games/lights-off/ui/use-lights-off-sound-effects";

export type LightsOffExampleState = {
  figure: LightsOffFigureState;
  /** 例を開いてから押したマス。同じマスを2回押したら、2つとも入る。 */
  pressedCells: readonly number[];
};

type TouchableExampleProps = {
  example: LightsOffHowToPlayExample;
  renderCaption?: (state: LightsOffExampleState) => ReactNode;
};

function pressExample(
  { figure, pressedCells }: LightsOffExampleState,
  cellIndex: number,
): LightsOffExampleState {
  return {
    figure: pressLightsOffFigure(figure, cellIndex),
    pressedCells: [...pressedCells, cellIndex],
  };
}

function hasSameMarks(
  left: LightsOffFigureState,
  right: LightsOffFigureState,
): boolean {
  return left.presses.every((marked, index) => marked === right.presses[index]);
}

/** 今の図が、手がかりのとおりに押していく途中の図と同じ間だけ、次のマスを指す。 */
function findHintCell(
  { figure: initialFigure, hintCellIndices }: LightsOffHowToPlayExample,
  figure: LightsOffFigureState,
): number | null {
  let followed = initialFigure;
  for (const hintCellIndex of hintCellIndices) {
    if (hasSameMarks(figure, followed)) {
      return hintCellIndex;
    }
    followed = pressLightsOffFigure(followed, hintCellIndex);
  }
  return null;
}

export function TouchableExample({
  example,
  renderCaption,
}: TouchableExampleProps) {
  const [state, setState] = useState<LightsOffExampleState>(() => ({
    figure: example.figure,
    pressedCells: [],
  }));
  const [operation, setOperation] = useState<LightsOffOperation | null>(null);
  const operationIdRef = useRef(0);
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた図ではなく最新の図から進める。
  const latestStateRef = useRef(state);
  const reportChange = useReportHowToPlayExampleChange();
  // 例は解き終える問題ではないので、全部消えてもクリア音を鳴らさない。
  useLightsOffSoundEffects(operation, "playing");

  function handlePressCell(cellIndex: number): void {
    const next = pressExample(latestStateRef.current, cellIndex);
    latestStateRef.current = next;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      cellIndex,
      marked: next.figure.presses[cellIndex] === true,
    });
    setState(next);
    // 例の下の言葉は押した跡を数えるので、盤面が始めに戻っても、元に戻すまでは変わったままになる。
    reportChange(
      renderCaption !== undefined || !hasSameMarks(next.figure, example.figure),
    );
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={state.figure}
          size="example"
          operation={operation}
          hintCellIndex={findHintCell(example, state.figure)}
          onPressCell={handlePressCell}
        />
      }
      caption={renderCaption?.(state)}
    />
  );
}
