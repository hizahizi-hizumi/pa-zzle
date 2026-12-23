import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import { ExampleHint } from "@/games/tents/ui/TentsHowToPlayDialog/ExampleHint";
import {
  createTentsExampleState,
  findSharedTentPartner,
  findTentsExampleHint,
  isTentsExampleSolved,
  judgeTentsExample,
  listTentsExamplePairs,
  type TentsExampleProblem,
} from "@/games/tents/ui/TentsHowToPlayDialog/example-board";
import {
  getTentsExampleLineNumbers,
  sharedTentCell,
  type TentsExampleRule,
  type TentsRuleExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";
import { PairOutlines } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableRuleExample/PairOutlines";
import { useShownState } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableRuleExample/use-shown-state";
import { useTouchableExample } from "@/games/tents/ui/TentsHowToPlayDialog/use-touchable-example";

type TouchableRuleExampleProps = { example: TentsRuleExample };

const pairLabels = { allowed: "組になる", disallowed: "組にならない" } as const;

const verdictLabels = {
  pair: pairLabels,
  "shared-tent": pairLabels,
  spacing: { allowed: "離れている", disallowed: "くっついている" },
  count: { allowed: "数字どおり", disallowed: "数字より多い" },
  "blocked-tree": {
    allowed: "ふさがっていない",
    disallowed: "ふさがっている",
  },
} as const satisfies Record<TentsExampleRule, HowToPlayVerdictLabels>;

/** いちばん狭い画面でも、例の盤面の幅に収まる短い言葉にする。 */
const problemNames = {
  touching: "くっついたテント",
  treeless: "隣に木が無い",
  "same-tree": "木1本に2つ以上",
  over: "数字より多い",
  blocked: "ふさがった木",
  unpairable: "テントの足りない木",
  "extra-tent": "テントが余る",
} as const satisfies Record<TentsExampleProblem, string>;

const partnerNames = {
  left: "右上は左の木と組",
  below: "右上は下の木と組",
} as const;

export function TouchableRuleExample({ example }: TouchableRuleExampleProps) {
  const { rule } = example;
  const {
    state,
    operation,
    progress,
    clearStepCount,
    completeClearAnimation,
    cycle,
    place,
    sweep,
    endSweep,
    cancelSweep,
  } = useTouchableExample(
    () => createTentsExampleState(example),
    (current) => isTentsExampleSolved(example, current),
  );
  const completed = progress !== "playing";
  const shown = useShownState(example, state);
  const hint = findTentsExampleHint(example, state);
  const lineNumbers = getTentsExampleLineNumbers(example);
  const { verdict, ruleProblem, otherProblem } = judgeTentsExample(
    example,
    shown,
    rule,
  );
  const pairsShown = rule === "shared-tent" && verdict === "allowed";
  const partner = pairsShown
    ? findSharedTentPartner(shown, sharedTentCell)
    : null;

  function describeRuleReason(): string | undefined {
    if (partner !== null) {
      return partnerNames[partner];
    }
    // 見出しの言葉が起きたことをそのまま言う例では、同じことを下で繰り返さない。
    return ruleProblem !== null && verdictLabels[rule] === pairLabels
      ? problemNames[ruleProblem]
      : undefined;
  }

  return (
    <HowToPlayExample
      figure={
        <TentsClearAnimation
          active={progress === "clearing"}
          stepCount={clearStepCount}
          onComplete={completeClearAnimation}
        >
          <HowToPlayFigure
            figure={state}
            completed={completed}
            interactionDisabled={completed}
            size="example"
            lineNumbers={lineNumbers}
            operation={operation}
            overlay={
              <>
                {pairsShown ? (
                  <PairOutlines
                    size={shown.board.size}
                    pairs={listTentsExamplePairs(shown)}
                  />
                ) : null}
                {hint === null ? null : (
                  <ExampleHint
                    hint={hint}
                    state={state}
                    lineNumbers={lineNumbers}
                  />
                )}
              </>
            }
            onCycleCell={cycle}
            onPlaceCell={place}
            onSweepGrass={sweep}
            onSweepEnd={endSweep}
            onSweepCancel={cancelSweep}
          />
        </TentsClearAnimation>
      }
      caption={
        <HowToPlayVerdict
          verdict={verdict}
          labels={verdictLabels[rule]}
          // 例が教える決まりも破っているときは、そのわけだけを言う。
          reason={
            ruleProblem !== null || otherProblem === null
              ? undefined
              : problemNames[otherProblem]
          }
          ruleReason={describeRuleReason()}
        />
      }
    />
  );
}
