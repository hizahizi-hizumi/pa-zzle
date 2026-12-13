import type { ReactNode } from "react";

import {
  type HowToPlayExampleArrangement,
  HowToPlayExamplePanel,
} from "@/components/HowToPlayExamplePanel";
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";

type HowToPlayRuleProps = {
  text: string;
  note?: string;
  examples: ReactNode;
  arrangement?: HowToPlayExampleArrangement;
  headingLevel?: 3 | 4;
  resettable?: boolean;
  ground?: ReactNode;
};

export function HowToPlayRule({
  text,
  note,
  examples,
  arrangement = "side-by-side",
  headingLevel = 3,
  resettable = true,
  ground,
}: HowToPlayRuleProps) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <Heading className="text-heading">
          <HowToPlayPhrases text={text} />
        </Heading>
        {note === undefined ? null : (
          <p className="text-body">
            <HowToPlayPhrases text={note} />
          </p>
        )}
      </div>
      <HowToPlayExamplePanel
        arrangement={arrangement}
        resettable={resettable}
        ground={ground}
      >
        {examples}
      </HowToPlayExamplePanel>
    </section>
  );
}
