import type { CSSProperties } from "react";

import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import {
  getTerminalScreenWidth,
  toTerminalCellWidths,
} from "@/games/takuzu/ui/board/terminal-geometry";
import { createTakuzuExampleBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import type { TakuzuHowToPlayReplacementCountFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/HowToPlayFigure";

type ReplacementCountExample = {
  figure: TakuzuHowToPlayReplacementCountFigure;
  howToPress: string;
};

type ReplacementCountExamplesProps = {
  examples: readonly ReplacementCountExample[];
};

/** 矢印（2 × 28px）と間隔（4 × 8px）で88pxを使い、残りを3コマに分ける。 */
const figureCellSizeClassName =
  "[--takuzu-figure-cell:min(40px,calc((100cqw-88px)/var(--takuzu-flow-frames)))] lg:[--takuzu-figure-cell:56px]";

const flowFramesStyle = {
  "--takuzu-flow-frames": 3 * toTerminalCellWidths(getTerminalScreenWidth(2)),
} as CSSProperties;

const pressWord = "押す";

export function ReplacementCountExamples({
  examples,
}: ReplacementCountExamplesProps) {
  return (
    // 図のマスの大きさを CSS 変数で渡す。自分では箱を作らず、図の並びを変えない。
    <div
      className={`contents ${figureCellSizeClassName}`}
      style={flowFramesStyle}
    >
      <HowToPlayFlowFigures
        renderFrame={(board, previous) => (
          <HowToPlayFigure
            example={createTakuzuExampleBoard(board)}
            size="inherited"
            currentCells={previous?.pressedCells}
          />
        )}
        figures={examples.map(({ figure, howToPress }) => ({
          frames: figure.frames,
          steps: figure.frames.slice(1).map(() => pressWord),
          caption: howToPress,
          count: { label: "置き直し", value: `${figure.correctionCount}回` },
        }))}
      />
    </div>
  );
}
