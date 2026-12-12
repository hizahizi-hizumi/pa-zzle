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
  /** 例が教える形のルール。渡さない例（光の届き方）は、判定を添えない。 */
  rule?: LightUpExampleRule;
};

/** ルールごとの判定の言葉。盤面に見える姿で言う。 */
export const lightUpVerdictLabels = {
  coverage: { allowed: "全部照らした", disallowed: "暗い床がある" },
  conflict: { allowed: "照らし合わない", disallowed: "照らし合う" },
  clue: { allowed: "数字どおり", disallowed: "数字より多い" },
} as const satisfies Record<LightUpExampleRule, HowToPlayVerdictLabels>;

/** 触って別のルールに反したときに、判定の下に添えるわけ。 */
const otherViolationReasons = {
  conflict: "照らし合う電球がある",
  clue: "数字より多い電球がある",
} as const;

/**
 * 形のルールの触れる例。押すと本番と同じに変わり、判定（✓ / ✕ / 途中）が本番の判定から求めた今の姿で替わる。
 * 違反の赤とちょうどの薄さが盤面に出るまで待つときは、判定の言葉も同じだけ待つ。
 * 押す所の手がかりは、例が最初の姿のときだけ付ける。
 */
export function TouchableRuleExample({
  figure,
  rule,
}: TouchableRuleExampleProps) {
  const { example, operation, cycle, place } = useTouchableExample(figure);
  const shown = useShownExample(example);
  const otherViolations =
    rule === undefined ? [] : listLightUpExampleOtherViolations(shown, rule);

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
        rule === undefined ? undefined : (
          <HowToPlayVerdict
            verdict={judgeLightUpExample(shown, rule)}
            labels={lightUpVerdictLabels[rule]}
            reason={
              otherViolations.length === 0
                ? undefined
                : otherViolations
                    .map((violation) => otherViolationReasons[violation])
                    .join("・")
            }
          />
        )
      }
    />
  );
}
