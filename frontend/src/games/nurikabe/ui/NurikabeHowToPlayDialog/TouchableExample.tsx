import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import {
  judgeNurikabeExample,
  type NurikabeExampleJudgement,
  type NurikabeExampleRule,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/example-board";
import type { NurikabeHowToPlayExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { TouchableFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableFigure";
import { useTouchableExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/use-touchable-example";

export type TouchableExampleCaption =
  | { kind: "rule"; rule: NurikabeExampleRule }
  | { kind: "clueCell" };

type TouchableExampleProps = {
  example: NurikabeHowToPlayExample;
  caption?: TouchableExampleCaption;
};

const shapeLabels: HowToPlayVerdictLabels = {
  allowed: "できる",
  disallowed: "できない",
};

const changeLabels: HowToPlayVerdictLabels = {
  allowed: "変えられた",
  disallowed: "変えられない",
};

const violationNames = {
  oversizedIslandCells: "数字より多い",
  undersizedIslandCells: "数字より少ない",
  crowdedIslandCells: "数字が2つ以上",
  numberlessIslandCells: "数字の無い島",
  isolatedSeaCells: "切れた海",
  seaBlockCorners: "2×2の海",
} as const satisfies Record<
  NonNullable<NurikabeExampleJudgement["violation"]>["kind"],
  string
>;

function renderRuleVerdict({ verdict, violation }: NurikabeExampleJudgement) {
  const name = violation === null ? undefined : violationNames[violation.kind];
  return (
    <HowToPlayVerdict
      verdict={verdict}
      labels={shapeLabels}
      ruleReason={violation?.ofRule ? name : undefined}
      reason={violation?.ofRule ? undefined : name}
    />
  );
}

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const touchable = useTouchableExample(example);
  const { session, changed, noticedBoard } = touchable;

  function renderCaption(shown: TouchableExampleCaption) {
    if (shown.kind === "clueCell") {
      return (
        <HowToPlayVerdict
          verdict={changed ? "allowed" : "disallowed"}
          labels={changeLabels}
        />
      );
    }
    return renderRuleVerdict(
      judgeNurikabeExample(session.problem, noticedBoard, shown.rule),
    );
  }

  return (
    <HowToPlayExample
      figure={<TouchableFigure example={example} touchable={touchable} />}
      caption={caption === undefined ? undefined : renderCaption(caption)}
    />
  );
}
