import { useCallback, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { useHowToPlayExampleSelection } from "@/components/how-to-play-example-selection";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import { TangramBoard } from "@/games/tangram/ui/board/TangramBoard";
import {
  actOnTangramExample,
  createTangramExampleBoard,
  describeTangramExampleRejection,
  hasTangramExampleChanged,
  isTangramExampleSolved,
} from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";
import type { TangramHowToPlayExample } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import {
  getTangramFigureBoxAttributes,
  tangramFigureLegClassName,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-size";
import { ActionHint } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/ActionHint";
import { useTangramSoundEffects } from "@/games/tangram/ui/use-tangram-sound-effects";

type TouchableExampleProps = {
  example: TangramHowToPlayExample;
  /** 例の下に出す判定。`completion` は完成したか、`placement` は置けるか。 */
  caption?: "completion" | "placement";
};

const completionLabels = { allowed: "完成", disallowed: "未完成" };
const placementLabels = { allowed: "置ける", disallowed: "置けない" };

export function TouchableExample({
  example: definition,
  caption,
}: TouchableExampleProps) {
  const { board, handPieces, action } = definition;
  const [example, setExample] = useState(() =>
    createTangramExampleBoard(definition),
  );
  const [touched, setTouched] = useState(false);
  const [holding, setHolding] = useState<{ cancel: () => void } | null>(null);
  const reportChange = useReportHowToPlayExampleChange();
  // 例は解き終える問題ではないので、影が埋まってもクリア音を鳴らさない。
  useTangramSoundEffects(example.operation, "playing");
  useHowToPlayExampleSelection(holding !== null, () => holding?.cancel());
  const rejection = describeTangramExampleRejection(example);

  function act(performed: TangramAction): void {
    // 持ち上げたピースを回すキーは、戻す・回すの2つの操作を続けて知らせるので、前の操作の後の盤面から進める。
    setExample((current) =>
      actOnTangramExample(current, definition, performed),
    );
    setTouched(true);
    reportChange(
      hasTangramExampleChanged(
        actOnTangramExample(example, definition, performed),
        definition,
      ),
    );
  }

  const changeHolding = useCallback((cancel: (() => void) | null) => {
    setHolding(cancel === null ? null : { cancel });
    if (cancel !== null) {
      setTouched(true);
    }
  }, []);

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
          <HowToPlayVerdict
            verdict={rejection === undefined ? "allowed" : "disallowed"}
            labels={placementLabels}
            ruleReason={rejection}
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
              puzzleState={example.puzzleState}
              operation={example.operation}
              interactionDisabled={false}
              handPieces={handPieces}
              embedded
              onHoldingChange={changeHolding}
              renderOverlay={(layout) =>
                touched ? null : (
                  <ActionHint
                    layout={layout}
                    puzzleState={example.puzzleState}
                    action={action}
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
