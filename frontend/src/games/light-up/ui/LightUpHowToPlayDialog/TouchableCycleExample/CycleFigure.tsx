import { ArrowRight } from "lucide-react";
import { Fragment } from "react";

import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import { parseCycleStep } from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import {
  type LightUpCycleFigure,
  parseLightUpFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { cn } from "@/lib/utils";

type CycleFigureProps = {
  cycle: LightUpCycleFigure;
  /** 今の姿にあたる図の番号。その図の外側に輪郭を引く。最後の図は最初の姿に戻ったところなので選ばない。 */
  currentFrame: number;
};

/** 読み上げの名前。触れる床と同じく、本番の盤面のマスの読み上げ名で言う。 */
const placementNames = {
  bulb: "電球",
  mark: "置かない印",
} as const satisfies Record<Exclude<LightUpPlacement, null>, string>;

function getStepName(rows: readonly string[]): string {
  const placement = parseCycleStep(rows);
  return placement === null ? "空白" : placementNames[placement];
}

const directionLeads = {
  forward: "押すたびに",
  backward: "右クリックでは",
} as const satisfies Record<LightUpCycleDirection, string>;

/** 読み上げでは、巡る順の図を1枚の絵として、向き・巡る順・今の姿を伝える。 */
function describeCycle(
  { direction, steps }: LightUpCycleFigure,
  currentFrame: number,
): string {
  const names = steps.map(({ rows }) => getStepName(rows));
  return `${directionLeads[direction]}${names.join("、")}の順に変わる。今は${names[currentFrame] ?? names[0]}`;
}

/**
 * 床のマスが巡る順の図。マス1つの姿を左から順に矢印でつなぎ、最後に最初の姿へ戻ったマスを置く。
 * 右クリックの図も左から右へ読み、並ぶ姿の順で逆に巡ることを示す。
 * マスは触れる例と同じ大きさの、本番の盤面のマスで描く。今の姿にあたるマスの外側に輪郭を引く。
 */
export function CycleFigure({ cycle, currentFrame }: CycleFigureProps) {
  return (
    <span
      role="img"
      aria-label={describeCycle(cycle, currentFrame)}
      className="flex items-center"
    >
      <span aria-hidden="true" inert className="flex items-center">
        {cycle.steps.map(({ rows }, frame) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 巡る順の姿は最初と最後が同じなので、並び順そのものが識別になる
          <Fragment key={frame}>
            {frame === 0 ? null : (
              <ArrowRight className="mx-1.5 size-5 shrink-0 text-muted-foreground" />
            )}
            <span
              className={cn(
                "rounded-xs outline-2 outline-offset-2",
                frame === currentFrame
                  ? "outline-foreground"
                  : "outline-transparent",
              )}
            >
              <HowToPlayFigure
                figure={parseLightUpFigure(rows)}
                size="example"
              />
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}
