import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { getNanpureExampleMarks } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import type { NanpureHowToPlayFlowFigure } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/nanpure/ui/NanpureHowToPlayDialog/HowToPlayBoard";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";

type MistakeCountExample = {
  figure: NanpureHowToPlayFlowFigure;
  flow: string;
};

type MistakeCountExamplesProps = {
  examples: readonly MistakeCountExample[];
};

/** 矢印（2 × 3文字 × 14px）、間隔（4 × 8px）で116pxを使う。 */
const figureCellSizeClassName =
  "[--nanpure-figure-cell:min(44px,calc((100cqw-116px)/3))] lg:[--nanpure-figure-cell:52px]";

export function MistakeCountExamples({ examples }: MistakeCountExamplesProps) {
  return (
    // 図の並びを変えずにサイズ変数を渡すため、箱を作らない。
    <div
      {...getPlaySceneAttributes(nanpureGroundDesign)}
      className={`contents ${figureCellSizeClassName}`}
    >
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
