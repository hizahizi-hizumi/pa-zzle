import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { getMagicSquareFrameUnits } from "@/games/magic-square/ui/board/board-layout";
import {
  ExampleBoard,
  MAGIC_SQUARE_EXAMPLE_CELL,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/ExampleBoard";
import { MAGIC_SQUARE_EXAMPLE_SIZE } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";
import type { MagicSquareHowToPlayFlowFigure } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";

type CorrectionCountExample = {
  figure: MagicSquareHowToPlayFlowFigure;
  flow: string;
};

type CorrectionCountExamplesProps = {
  examples: readonly CorrectionCountExample[];
};

/**
 * 姿1つの幅。ルールの例と同じマスの大きさを上限にし、姿と矢印が1行に収まらない幅でだけ、収まる大きさまで小さくする。
 * 1行の幅は、姿と、姿の間の矢印（`HowToPlayFlowFigures` は、矢印の名前のいちばん長い行の字数を、補いの文字の大きさで取り、
 * 1.75rem を下回らない）と、姿と矢印の間（0.5rem）。
 */
function getFrameWidth(
  columns: number,
  frameCount: number,
  stepChars: number,
): string {
  const arrowCount = frameCount - 1;
  const arrowWidth = `max(${stepChars} * var(--text-supporting), 1.75rem)`;
  const gaps = `${frameCount + arrowCount - 1} * 0.5rem`;
  return `min(${columns} * ${MAGIC_SQUARE_EXAMPLE_CELL}, (100cqw - ${arrowCount} * ${arrowWidth} - ${gaps}) / ${frameCount})`;
}

export function CorrectionCountExamples({
  examples,
}: CorrectionCountExamplesProps) {
  const frameCount = Math.max(
    ...examples.map(({ figure }) => figure.frames.length),
  );
  const stepChars = Math.max(
    ...examples.flatMap(({ figure }) =>
      figure.steps.flatMap((step) =>
        step.split("/").map((line) => [...line].length),
      ),
    ),
  );
  const [first] = examples;
  const columns =
    first === undefined
      ? 1
      : getMagicSquareFrameUnits(MAGIC_SQUARE_EXAMPLE_SIZE, first.figure.region)
          .columns;
  const frameWidth = getFrameWidth(columns, frameCount, stepChars);
  return (
    <HowToPlayFlowFigures
      renderFrame={({ session, region }) => (
        <span inert className="flex">
          <ExampleBoard
            session={session}
            region={region}
            selectedCellIndex={session.selectedCellIndex}
            width={frameWidth}
          />
        </span>
      )}
      figures={examples.map(({ figure, flow }) => ({
        frames: figure.frames.map((session) => ({
          session,
          region: figure.region,
        })),
        steps: figure.steps,
        caption: flow,
        count: { label: "置き直し", value: `${figure.correctionCount}回` },
      }))}
    />
  );
}
