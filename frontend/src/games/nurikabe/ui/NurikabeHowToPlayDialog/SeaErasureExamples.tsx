import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { nurikabeFlowFrameCellClassName } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/HowToPlayFigure";
import type {
  NurikabeSeaErasureFlow,
  NurikabeSeaErasureStep,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/sea-erasure-flow";
import { NURIKABE_SEA_ERASURE_LABEL } from "@/games/nurikabe/ui/score-vocabulary";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";

type SeaErasureExample = {
  flow: NurikabeSeaErasureFlow;
  caption: string;
};

type SeaErasureExamplesProps = {
  examples: readonly SeaErasureExample[];
};

const stepNames = {
  press: "押す",
  pressSoon: "すぐ/押す",
  pressLater: "後で/押す",
  undo: PLAY_OPERATION_PHRASES.undo,
} as const satisfies Record<NurikabeSeaErasureStep["kind"], string>;

export function SeaErasureExamples({ examples }: SeaErasureExamplesProps) {
  return (
    // 図のマスの大きさを CSS 変数で渡す。自分では箱を作らず、図の並びを変えない。
    <div className={`contents ${nurikabeFlowFrameCellClassName}`}>
      <HowToPlayFlowFigures
        renderFrame={({ board, cells, pressedCell }) => (
          <HowToPlayFigure
            width={board.width}
            height={board.height}
            cells={cells}
            size="inherited"
            pressedCell={pressedCell}
          />
        )}
        figures={examples.map(({ flow, caption }) => ({
          frames: flow.frames,
          steps: flow.steps.map(({ kind }) => stepNames[kind]),
          caption,
          count: {
            label: NURIKABE_SEA_ERASURE_LABEL,
            value: `${flow.seaErasureCount}マス`,
          },
        }))}
      />
    </div>
  );
}
