import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { isSlidePuzzleSolved } from "@/games/slide-puzzle/puzzle/state";
import {
  findSlidePuzzleExampleHintTile,
  judgeSlidePuzzleExampleTiles,
  type SlidePuzzleHintedExample,
  type SlidePuzzleHowToPlayExample,
} from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/example-board";
import { HowToPlayBoard } from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/HowToPlayBoard";
import {
  CarryCaption,
  slideRejectionReason,
} from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/TouchableExample/CarryCaption";
import { useTouchableExample } from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/TouchableExample/use-touchable-example";

type TouchableExampleProps =
  | {
      example: SlidePuzzleHowToPlayExample;
      caption?: "tile-verdicts" | "solved";
    }
  | { example: SlidePuzzleHintedExample; caption: "carry" };

const solvedLabels = { allowed: "完成", disallowed: "未完成" };

const tileVerdictLabels = {
  allowed: "スライドする",
  disallowed: "スライドしない",
};

export function TouchableExample(props: TouchableExampleProps) {
  const { example, caption } = props;
  const { state, operation, clearing, tap, finishClearing } =
    useTouchableExample(example);
  const tileVerdicts = judgeSlidePuzzleExampleTiles(state.board);

  function renderCaption() {
    switch (props.caption) {
      case undefined:
        return undefined;
      case "tile-verdicts":
        return (
          <HowToPlayMarkLegend
            labels={tileVerdictLabels}
            shownMarks={{
              allowed: [...tileVerdicts.values()].includes(true),
              disallowed: [...tileVerdicts.values()].includes(false),
            }}
          />
        );
      case "carry":
        return <CarryCaption example={props.example} state={state} />;
      case "solved":
        return (
          <HowToPlayVerdict
            verdict={
              isSlidePuzzleSolved(state.board) ? "allowed" : "disallowed"
            }
            labels={solvedLabels}
            reason={
              state.lastMove?.type === "rejected"
                ? slideRejectionReason
                : undefined
            }
          />
        );
    }
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayBoard
          board={state.board}
          size="example"
          operation={operation}
          clearing={clearing}
          hintTile={
            clearing ? null : findSlidePuzzleExampleHintTile(example, state)
          }
          tileVerdicts={caption === "tile-verdicts" ? tileVerdicts : undefined}
          onSlideTile={tap}
          onClearAnimationComplete={finishClearing}
        />
      }
      caption={renderCaption()}
    />
  );
}
