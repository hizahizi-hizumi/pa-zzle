import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import {
  type LightsOffFigureState,
  type LightsOffHowToPlayExample,
  pressLightsOffFigure,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/HowToPlayFigure";
import { useLightsOffSoundEffects } from "@/games/lights-off/ui/use-lights-off-sound-effects";

type TouchableExampleProps = {
  example: LightsOffHowToPlayExample;
  /** 全部消えたかを、例の下に添える。 */
  judged?: boolean;
};

const solvedLabels = { allowed: "完成", disallowed: "未完成" };

function hasSameLights(
  left: LightsOffFigureState,
  right: LightsOffFigureState,
): boolean {
  return left.lights.every((lit, index) => lit === right.lights[index]);
}

/** 今の図が、手がかりのとおりに押していく途中の図と同じ間だけ、次のマスを指す。 */
function findHintCell(
  { figure: initialFigure, hintCellIndices }: LightsOffHowToPlayExample,
  figure: LightsOffFigureState,
): number | null {
  let followed = initialFigure;
  for (const hintCellIndex of hintCellIndices) {
    if (hasSameLights(figure, followed)) {
      return hintCellIndex;
    }
    followed = pressLightsOffFigure(followed, hintCellIndex);
  }
  return null;
}

export function TouchableExample({
  example,
  judged = false,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  const [operation, setOperation] = useState<LightsOffOperation | null>(null);
  const operationIdRef = useRef(0);
  // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、描いた図ではなく最新の図から進める。
  const latestFigureRef = useRef(figure);
  const reportChange = useReportHowToPlayExampleChange();
  // 例は解き終える問題ではないので、全部消えてもクリア音を鳴らさない。
  useLightsOffSoundEffects(operation, "playing");

  function handlePressCell(cellIndex: number): void {
    const next = pressLightsOffFigure(latestFigureRef.current, cellIndex);
    latestFigureRef.current = next;
    operationIdRef.current += 1;
    setOperation({ id: operationIdRef.current, cellIndex });
    setFigure(next);
    reportChange(!hasSameLights(next, example.figure));
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
          operation={operation}
          hintCellIndex={findHintCell(example, figure)}
          onPressCell={handlePressCell}
        />
      }
      caption={
        judged ? (
          <HowToPlayVerdict
            verdict={areAllLightsOff(figure.lights) ? "allowed" : "incomplete"}
            labels={solvedLabels}
          />
        ) : undefined
      }
    />
  );
}
