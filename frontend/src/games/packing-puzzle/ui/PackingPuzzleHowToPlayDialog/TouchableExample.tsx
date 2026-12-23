import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import {
  getPackingPuzzleExampleHint,
  isPackingPuzzleExampleSolved,
  judgePackingPuzzlePlacement,
  judgePackingPuzzleTurn,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/example-board";
import type { PackingPuzzleHowToPlayExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import {
  getPackingPuzzleFigureBoxStyle,
  packingPuzzleFigureCellClassName,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-size";
import { ExampleCaption } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample/ExampleCaption";
import { MoveHint } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample/MoveHint";
import { useTouchableExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample/use-touchable-example";

type TouchableExampleProps = {
  example: PackingPuzzleHowToPlayExample;
  /** 例の下に出す判定。`completion` は完成したか、`placement` は置けるか、`turn` は回すと入るか。 */
  caption?: "completion" | "placement" | "turn";
};

const completionLabels = { allowed: "完成", disallowed: "未完成" };
const placementLabels = {
  allowed: "置ける",
  done: "置けた",
  disallowed: "置けない",
};
const turnLabels = {
  allowed: "回すと入る",
  done: "入った",
  disallowed: "回しても入らない",
};

export function TouchableExample({
  example: definition,
  caption,
}: TouchableExampleProps) {
  const { example, holding, act, changeHolding } =
    useTouchableExample(definition);
  const { board } = definition;
  const { puzzleState, operation } = example;
  const hint = holding
    ? null
    : getPackingPuzzleExampleHint(example, definition);

  function renderCaption() {
    switch (caption) {
      case undefined:
        return undefined;
      case "completion":
        return (
          <HowToPlayVerdict
            verdict={
              isPackingPuzzleExampleSolved(example, definition)
                ? "allowed"
                : "incomplete"
            }
            labels={completionLabels}
          />
        );
      case "placement":
        return (
          <ExampleCaption
            answer={judgePackingPuzzlePlacement(example, definition)}
            labels={placementLabels}
          />
        );
      case "turn":
        return (
          <ExampleCaption
            answer={judgePackingPuzzleTurn(example, definition)}
            labels={turnLabels}
          />
        );
    }
  }

  return (
    <HowToPlayExample
      figure={
        <div className={packingPuzzleFigureCellClassName}>
          <div style={getPackingPuzzleFigureBoxStyle(board)}>
            <PackingPuzzleBoard
              board={board}
              puzzleState={puzzleState}
              operation={operation}
              interactionDisabled={false}
              embedded
              onHoldingChange={changeHolding}
              renderOverlay={(layout) =>
                hint === null ? null : (
                  <MoveHint
                    layout={layout}
                    board={board}
                    puzzleState={puzzleState}
                    action={hint}
                  />
                )
              }
              onTapPiece={(pieceIndex) => act({ type: "tap", pieceIndex })}
              onDropPiece={(pieceIndex, position) =>
                act({ type: "drop", pieceIndex, position })
              }
            />
          </div>
        </div>
      }
      caption={renderCaption()}
    />
  );
}
