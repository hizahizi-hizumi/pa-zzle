import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { TangramBoard } from "@/games/tangram/ui/board/TangramBoard";
import {
  actOnTangramExample,
  createTangramExampleBoard,
  describeTangramExampleRejection,
  findTangramExampleSpot,
  getTangramExampleHint,
  isTangramExampleSolved,
  judgeTangramPiece,
} from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";
import type { TangramHowToPlayExample } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import {
  getTangramFigureBoxAttributes,
  tangramFigureLegClassName,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-size";
import { ActionHint } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/ActionHint";
import { PlacementCaption } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/PlacementCaption";
import { SnapCaption } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/SnapCaption";
import { useTouchableExample } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/use-touchable-example";

type TouchableExampleProps = {
  example: TangramHowToPlayExample;
  /** 例の下に出す言葉。`completion` は完成したか、`placement` は置けるか、`snap` はどこに合うか。 */
  caption?: "completion" | "placement" | "snap";
  /** 置けない例で、試す前に添えるわけ。 */
  blockedReason?: string;
};

const completionLabels = { allowed: "完成", disallowed: "未完成" };

export function TouchableExample({
  example: definition,
  caption,
  blockedReason,
}: TouchableExampleProps) {
  const { example, holding, touched, act, changeHolding } =
    useTouchableExample(definition);
  const { board, handPieces } = definition;
  const { puzzleState, operation } = example;
  const rejection = describeTangramExampleRejection(example);
  const hinted = actOnTangramExample(
    createTangramExampleBoard(definition),
    definition,
    definition.action,
  );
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
            answer={judgeTangramPiece(example, definition)}
            blockedReason={blockedReason}
            rejection={rejection}
          />
        );
      case "snap":
        return (
          <SnapCaption
            spot={
              findTangramExampleSpot(example, definition) ??
              findTangramExampleSpot(hinted, definition)!
            }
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
