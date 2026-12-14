import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { getNanpureExampleMarks } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import type { NanpureHowToPlayFlowFigure } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/nanpure/ui/NanpureHowToPlayDialog/HowToPlayBoard";

type MistakeCountExample = {
  figure: NanpureHowToPlayFlowFigure;
  flow: string;
};

type MistakeCountExamplesProps = {
  examples: readonly MistakeCountExample[];
};

/** 3コマの外枠（3 × 4px）、矢印（2 × 3文字 × 14px）、間隔（4 × 8px）で128pxを使う。 */
const figureCellSizeClassName =
  "[--nanpure-figure-cell:min(40px,calc((100cqw-128px)/3))] lg:[--nanpure-figure-cell:52px]";

export function MistakeCountExamples({ examples }: MistakeCountExamplesProps) {
  return (
    // 図の並びを変えずにサイズ変数を渡すため、箱を作らない。
    <div className={`contents ${figureCellSizeClassName}`}>
      <HowToPlayFlowFigures
        renderFrame={({ region, session }) => {
          const marks = getNanpureExampleMarks(session);
          // 選択色を付けると、取り消して空きに戻った姿が入力済みのように見える。
          return (
            <HowToPlayBoard
              region={region}
              board={session.puzzleState}
              clues={session.problem.clues}
              notes={session.notes}
              selectedCellIndex={null}
              conflictCellIndices={marks.conflictCellIndices}
              mistakeCellIndices={marks.mistakeCellIndices}
            />
          );
        }}
        figures={examples.map(({ figure, flow }) => ({
          frames: figure.frames.map((session) => ({
            region: figure.region,
            session,
          })),
          steps: figure.steps,
          caption: flow,
          count: {
            label: "ミス",
            value: `${figure.frames.at(-1)?.mistakeCount ?? 0}回`,
          },
        }))}
      />
    </div>
  );
}
