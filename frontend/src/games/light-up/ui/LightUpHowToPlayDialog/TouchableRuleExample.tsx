import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  findLightUpExampleHintCell,
  judgeLightUpExample,
  type LightUpExampleRule,
  listLightUpExampleOtherViolations,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import type { LightUpHowToPlayBoard } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { useShownExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableRuleExample/use-shown-example";
import { useTouchableExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/use-touchable-example";

type TouchableRuleExampleProps = {
  figure: LightUpHowToPlayBoard;
  rule?: LightUpExampleRule;
};

const lightUpVerdictLabels = {
  // 死角が残る姿は淡く「途中」と言うので、✕ の言葉は画面に出ない。
  coverage: { allowed: "全部映した", disallowed: "死角がある" },
  conflict: { allowed: "映り合わない", disallowed: "映り合う" },
  clue: { allowed: "数字どおり", disallowed: "数字より多い" },
} as const satisfies Record<LightUpExampleRule, HowToPlayVerdictLabels>;

/** いちばん狭い画面でも、例の盤面の幅に収まる短い言葉にする。 */
const otherViolationReasons = {
  conflict: "映り合うカメラ",
  clue: "数字より多いカメラ",
} as const;

export function TouchableRuleExample({
  figure,
  rule,
}: TouchableRuleExampleProps) {
  const { example, operation, cycle, place } = useTouchableExample(figure);
  const shown = useShownExample(example);
  // 赤くなる違反が2つ重なっても、わけは1行に収まるよう、映り合うカメラを先に1つだけ言う。
  const otherViolation = listLightUpExampleOtherViolations(shown, rule)[0];
  const reason =
    otherViolation === undefined
      ? undefined
      : otherViolationReasons[otherViolation];

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={example}
          size="example"
          operation={operation}
          hintCell={findLightUpExampleHintCell(figure, example)}
          onCycleCell={cycle}
          onPlaceCell={place}
        />
      }
      caption={
        rule === undefined ? (
          <HowToPlayCaptionLayers
            layers={Object.entries(otherViolationReasons).map(
              ([violation, text]) => ({
                id: violation,
                shown: violation === otherViolation,
                content: text,
              }),
            )}
          />
        ) : (
          <HowToPlayVerdict
            verdict={judgeLightUpExample(shown, rule)}
            labels={lightUpVerdictLabels[rule]}
            reason={reason}
          />
        )
      }
    />
  );
}
