import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import {
  getLightsOffFigureLights,
  type LightsOffHowToPlayExample,
  pressLightsOffFigure,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/HowToPlayFigure";
import { useLightsOffSoundEffects } from "@/games/lights-off/ui/use-lights-off-sound-effects";

type TouchableExampleProps = {
  example: LightsOffHowToPlayExample;
  showsVerdict?: boolean;
};

const solvedLabels = { allowed: "完成", disallowed: "未完成" };

export function TouchableExample({
  example,
  showsVerdict = false,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  const [operation, setOperation] = useState<LightsOffOperation | null>(null);
  const operationIdRef = useRef(0);
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた図ではなく最新の図から進める。
  const latestFigureRef = useRef(figure);
  const reportChange = useReportHowToPlayExampleChange();
  // 例は解き終える問題ではないので、全部消えてもクリア音を鳴らさない。
  useLightsOffSoundEffects(operation, "playing");
  const untouched = listFlaggedLightsOffCells(figure.presses).length === 0;

  function handlePressCell(cellIndex: number): void {
    const next = pressLightsOffFigure(latestFigureRef.current, cellIndex);
    latestFigureRef.current = next;
    operationIdRef.current += 1;
    setOperation({
      id: operationIdRef.current,
      cellIndex,
      marked: next.presses[cellIndex] === true,
    });
    setFigure(next);
    reportChange(listFlaggedLightsOffCells(next.presses).length > 0);
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
          operation={operation}
          hintCellIndex={untouched ? example.hintCellIndex : null}
          onPressCell={handlePressCell}
        />
      }
      caption={
        showsVerdict ? (
          <HowToPlayVerdict
            verdict={
              areAllLightsOff(getLightsOffFigureLights(figure))
                ? "allowed"
                : "disallowed"
            }
            labels={solvedLabels}
          />
        ) : undefined
      }
    />
  );
}
