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
  /** 始めの図から今の図までに押したマス。始めの図に戻ったら空にする。 */
  pressedCells: readonly number[];
};

type TouchableExampleProps = {
  example: LightsOffHowToPlayExample;
  renderCaption?: (state: LightsOffExampleState) => ReactNode;
};

function pressExample(
  example: LightsOffHowToPlayExample,
  { figure, pressedCells }: LightsOffExampleState,
  cellIndex: number,
): LightsOffExampleState {
  const next = pressLightsOffFigure(figure, cellIndex);
  const returned = next.presses.every(
    (pressed, index) => pressed === example.figure.presses[index],
  );
  return {
    figure: next,
    pressedCells: returned ? [] : [...pressedCells, cellIndex],
  };
}

/** 手がかりのとおりに押している間だけ、次のマスを指す。 */
function findHintCell(
  { hintCellIndices }: LightsOffHowToPlayExample,
  { pressedCells }: LightsOffExampleState,
): number | null {
  const followed = pressedCells.every(
    (cellIndex, order) => cellIndex === hintCellIndices[order],
  );
  return followed ? (hintCellIndices[pressedCells.length] ?? null) : null;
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
    const next = pressExample(example, latestStateRef.current, cellIndex);
    latestStateRef.current = next;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      cellIndex,
      marked: next.figure.presses[cellIndex] === true,
    });
    setState(next);
    reportChange(next.pressedCells.length > 0);
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={state.figure}
          size="example"
          operation={operation}
          hintCellIndex={findHintCell(example, state)}
          onPressCell={handlePressCell}
        />
      }
      caption={renderCaption?.(state)}
    />
  );
}
