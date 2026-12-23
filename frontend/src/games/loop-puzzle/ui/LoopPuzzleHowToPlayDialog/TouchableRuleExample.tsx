import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { listLoopPuzzleBranchingDots } from "@/games/loop-puzzle/puzzle/loop";
import {
  countLoopPuzzleExampleClueLines,
  findLoopPuzzleExampleHintEdge,
  judgeLoopPuzzleExample,
  type LoopPuzzleExampleRule,
  type LoopPuzzleExampleViolation,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import type { LoopPuzzleHowToPlayExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayBoard";
import { useShownFigure } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableRuleExample/use-shown-figure";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";

type TouchableRuleExampleProps = {
  example: LoopPuzzleHowToPlayExample;
  rule: LoopPuzzleExampleRule;
};

const allowedLabels = {
  clue: "数字どおり",
  path: "ひとつながり",
  loop: "輪が1つ",
} as const satisfies Record<LoopPuzzleExampleRule, string>;

const violationLabels = {
  over: "数字より多い",
  branching: "枝分かれ",
  "many-loops": "輪が2つ",
} as const satisfies Record<LoopPuzzleExampleViolation, string>;

/** その例のルールに合わない盤面に、判定の前から付けておく言葉。 */
const initialViolations = {
  clue: "over",
  path: "branching",
  loop: "many-loops",
} as const satisfies Record<LoopPuzzleExampleRule, LoopPuzzleExampleViolation>;

export function TouchableRuleExample({
  example,
  rule,
}: TouchableRuleExampleProps) {
  const touchable = useTouchableExample(example);
  const { board } = example;
  const { puzzleState } = touchable.session;
  const shown = useShownFigure({ board, edgeStates: puzzleState });
  const judgement = judgeLoopPuzzleExample(shown, rule);
  const hasCross = shown.edgeStates.includes("cross");
  const branching =
    rule !== "path" &&
    listLoopPuzzleBranchingDots(board, shown.edgeStates).length > 0;

  function getRuleReason(): string | undefined {
    if (rule === "clue") {
      return `柵は${countLoopPuzzleExampleClueLines(shown)}つ`;
    }
    if (judgement.verdict === "incomplete" && judgement.deadEnd) {
      return "行き止まり";
    }
    // ×は、操作のタブより先にこの例で出ることがある。
    return hasCross ? "×は柵を立てない印" : undefined;
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayBoard
          touchable={touchable}
          hintEdge={findLoopPuzzleExampleHintEdge(example, puzzleState)}
        />
      }
      caption={
        <HowToPlayVerdict
          verdict={judgement.verdict}
          labels={{
            allowed: allowedLabels[rule],
            disallowed:
              violationLabels[
                judgement.verdict === "disallowed"
                  ? judgement.violation
                  : initialViolations[rule]
              ],
          }}
          reason={branching ? "枝分かれした柵" : undefined}
          ruleReason={getRuleReason()}
        />
      }
    />
  );
}
