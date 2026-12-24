import { HowToPlayRule } from "@/components/HowToPlayRule";
import type { Make24HowToPlayExample } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { FigureGround } from "@/games/make-24/ui/Make24HowToPlayDialog/FigureGround";
import { TouchableExample } from "@/games/make-24/ui/Make24HowToPlayDialog/TouchableExample";

type RuleWithExamplesProps = {
  text: string;
  note?: string;
  headingLevel?: 3 | 4;
  examples: readonly Make24HowToPlayExample[];
};

export function RuleWithExamples({ examples, ...rule }: RuleWithExamplesProps) {
  return (
    <HowToPlayRule
      {...rule}
      arrangement="stacked"
      ground={<FigureGround />}
      examples={examples.map((example) => (
        <TouchableExample key={example.label} example={example} />
      ))}
    />
  );
}
