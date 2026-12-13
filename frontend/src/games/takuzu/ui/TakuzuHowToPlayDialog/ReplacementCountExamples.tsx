import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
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

/**
 * 図のマスの大きさ。広い画面ではルールの例と同じ 56px にする。
 * 狭い画面でも、ルールの例と同じ大きさ（40px）を上限にし、3つの姿と2つの矢印が1行に収まらない幅でだけ、収まる大きさまで小さくする。
 * 1行の幅は、6マスと、姿の外枠（3 × 4px）、矢印のまとまり（2 × 28px）、その間（4 × 8px）。
 */
const figureCellSizeClassName =
  "[--takuzu-figure-cell:min(40px,calc((100cqw-100px)/6))] lg:[--takuzu-figure-cell:56px]";

const pressWord = "押す";

export function ReplacementCountExamples({
  examples,
}: ReplacementCountExamplesProps) {
  return (
    // 図のマスの大きさを CSS 変数で渡す。自分では箱を作らず、図の並びを変えない。
    <div className={`contents ${figureCellSizeClassName}`}>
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
