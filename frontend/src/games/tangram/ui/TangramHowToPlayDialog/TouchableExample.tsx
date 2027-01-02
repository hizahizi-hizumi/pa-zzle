import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { TangramBoard } from "@/games/tangram/ui/board/TangramBoard";
import {
  describeTangramExampleRejection,
  getTangramExampleHint,
  isTangramExampleSolved,
  judgeTangramPiece,
  tangramObstacleReasons,
} from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";
import type { TangramHowToPlayExample } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import {
  getTangramFigureBoxAttributes,
  tangramFigureLegClassName,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-size";
import { ActionHint } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/ActionHint";
import { PlacementCaption } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/PlacementCaption";
import { useTouchableExample } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/use-touchable-example";

type TouchableExampleProps = {
  example: TangramHowToPlayExample;
  /** 例の下に出す判定。`completion` は完成したか、`placement` は置けるか。 */
  caption?: "completion" | "placement";
};

const completionLabels = { allowed: "完成", disallowed: "未完成" };

export function TouchableExample({
  example: definition,
  caption,
}: TouchableExampleProps) {
  const { example, holding, touched, act, changeHolding } =
    useTouchableExample(definition);
  const { board, handPieces } = definition;
  const { puzzleState, operation } = example;
  const rejection = describeTangramExampleRejection(example);
  const hint = holding ? null : getTangramExampleHint(example, definition);

  function renderCaption() {
    switch (caption) {
      case undefined:
        return undefined;
      case "completion":
        return (
          <HowToPlayVerdict
            verdict={
              isTangramExampleSolved(example, definition)
                ? "allowed"
                : "incomplete"
            }
            labels={completionLabels}
            reason={rejection}
          />
        );
      case "placement":
        return (
          <PlacementCaption
            // 弾かれた直後は、ほかに入る所や向きがあっても、試した手の結果を言う。
            answer={
              rejection === undefined
                ? judgeTangramPiece(example, definition)
                : "disallowed"
            }
            ruleReason={rejection ?? tangramObstacleReasons.piece}
          />
        );
    }
  }

  return (
    <HowToPlayExample
      figure={
        <div className={tangramFigureLegClassName}>
          <div {...getTangramFigureBoxAttributes(definition)}>
            <TangramBoard
              board={board}
              puzzleState={puzzleState}
              operation={operation}
              interactionDisabled={false}
              handPieces={handPieces}
              embedded
              onHoldingChange={changeHolding}
              renderOverlay={(layout) =>
                hint === null ? null : (
                  <ActionHint
                    layout={layout}
                    puzzleState={puzzleState}
                    action={hint}
                    settling={touched}
                  />
                )
              }
              onTapPiece={(pieceIndex) => act({ type: "tap", pieceIndex })}
              onFlipPiece={(pieceIndex) => act({ type: "flip", pieceIndex })}
              onDropPiece={(pieceIndex, center) =>
                act({ type: "drop", pieceIndex, center })
              }
            />
          </div>
        </div>
      }
      caption={renderCaption()}
    />
  );
}
