import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  judgePearlLoopExample,
  type PearlLoopExampleRule,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/example-board";
import type { PearlLoopHowToPlayExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { ExampleBoard } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/TouchableExample/ExampleBoard";
import { useTouchableExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/use-touchable-example";

type TouchableExampleProps = {
  example: PearlLoopHowToPlayExample;
  /** 渡すと、そのルールに合うかを例の下に出す。 */
  rule?: PearlLoopExampleRule;
};

const labels: HowToPlayVerdictLabels = {
  allowed: "できる",
  disallowed: "できない",
};

export function TouchableExample({ example, rule }: TouchableExampleProps) {
  const touchable = useTouchableExample(example);
  return (
    <HowToPlayExample
      figure={<ExampleBoard touchable={touchable} />}
      caption={
        rule === undefined ? undefined : (
          <HowToPlayVerdict
            labels={labels}
            {...judgePearlLoopExample(touchable.example, rule)}
          />
        )
      }
    />
  );
}
