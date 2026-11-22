import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import {
  findHakoiriMusumeExampleHint,
  judgeHakoiriMusumeExampleStep,
  listHakoiriMusumeDirectionMarks,
  listHakoiriMusumeTargetArrivals,
  listHakoiriMusumeTouchLockPieces,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";
import type {
  HakoiriMusumeHowToPlayExample,
  HakoiriMusumeMarkedExample,
  HakoiriMusumeStepExample,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";
import { hakoiriMusumeFigureCellClassNames } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-size";
import { HowToPlayBoard } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/HowToPlayBoard";
import { ExampleCaption } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/TouchableExample/ExampleCaption";
import { useTouchableExample } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/TouchableExample/use-touchable-example";

type StepLabels = { allowed: string; done: string; disallowed: string };

/**
 * 例の下に出す言葉。
 * - `marks`: 駒の周りに付けた札の凡例。
 * - `verdict`: 例が見せる手が通るか。
 * - `event`: 例が見せる手で起きること。
 * - `arrivals`: 娘がみな行き先に着いて完成したか。
 */
type TouchableExampleProps =
  | { caption?: undefined; example: HakoiriMusumeHowToPlayExample }
  | { caption: "marks"; example: HakoiriMusumeMarkedExample }
  | {
      caption: "verdict";
      example: HakoiriMusumeStepExample;
      labels: StepLabels;
    }
  | {
      caption: "event";
      example: HakoiriMusumeStepExample;
      labels: Pick<StepLabels, "allowed" | "done">;
    }
  | { caption: "arrivals"; example: HakoiriMusumeHowToPlayExample };

const markLabels = { allowed: "動かせる", disallowed: "動かせない" };

export function TouchableExample(props: TouchableExampleProps) {
  const { example } = props;
  const { layout } = example;
  const { state, cleared, movePiece } = useTouchableExample(example);
  const marks =
    props.caption === "marks"
      ? listHakoiriMusumeDirectionMarks(
          layout,
          state,
          props.example.markedPieceIndex,
        )
      : [];

  const hint = findHakoiriMusumeExampleHint(example, state);

  function renderCaption() {
    switch (props.caption) {
      case undefined:
        return undefined;
      case "marks":
        return (
          <HowToPlayMarkLegend
            labels={markLabels}
            shownMarks={{
              allowed: marks.some(({ allowed }) => allowed),
              disallowed: marks.some(({ allowed }) => !allowed),
            }}
          />
        );
      case "verdict":
        return (
          <ExampleCaption
            kind="verdict"
            answer={judgeHakoiriMusumeExampleStep(props.example, state)}
            labels={props.labels}
          />
        );
      case "event":
        return (
          <ExampleCaption
            kind="event"
            answer={judgeHakoiriMusumeExampleStep(props.example, state)}
            labels={props.labels}
          />
        );
      case "arrivals":
        return (
          <ExampleCaption
            kind="arrivals"
            arrivals={listHakoiriMusumeTargetArrivals(layout, state)}
          />
        );
    }
  }

  return (
    <HowToPlayExample
      figure={
        <div className={hakoiriMusumeFigureCellClassNames.example}>
          <HowToPlayBoard
            layout={layout}
            pieces={state.pieces}
            clearing={cleared}
            onMovePiece={movePiece}
            hint={hint}
            marks={marks}
            touchLockPieceIndices={listHakoiriMusumeTouchLockPieces(
              example,
              state,
              hint,
            )}
          />
        </div>
      }
      caption={renderCaption()}
    />
  );
}
