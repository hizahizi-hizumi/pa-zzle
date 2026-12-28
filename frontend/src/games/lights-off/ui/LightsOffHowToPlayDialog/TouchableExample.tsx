import { useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import {
  getLightsOffFigureLights,
  type LightsOffHowToPlayExample,
  pressLightsOffFigure,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/HowToPlayFigure";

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
  const reportChange = useReportHowToPlayExampleChange();
  const untouched = listFlaggedLightsOffCells(figure.presses).length === 0;

  function handlePressCell(cellIndex: number): void {
    const next = pressLightsOffFigure(figure, cellIndex);
    setFigure(next);
    reportChange(listFlaggedLightsOffCells(next.presses).length > 0);
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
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
