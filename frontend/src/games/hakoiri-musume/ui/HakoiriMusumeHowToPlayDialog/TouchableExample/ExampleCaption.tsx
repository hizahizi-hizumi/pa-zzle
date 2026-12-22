import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { getHakoiriMusumeTargetMark } from "@/games/hakoiri-musume/ui/board/HakoiriMusumePieceFace";
import type { HakoiriMusumeStepAnswer } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";

type StepCaptionLabels = Record<HakoiriMusumeStepAnswer, string>;

type ExampleCaptionProps =
  | {
      kind: "verdict";
      answer: HakoiriMusumeStepAnswer;
      labels: StepCaptionLabels;
    }
  | {
      kind: "event";
      answer: HakoiriMusumeStepAnswer;
      labels: Pick<StepCaptionLabels, "allowed" | "done">;
    }
  | { kind: "arrivals"; arrivals: readonly boolean[] };

const arrivalLabels: HowToPlayVerdictLabels = {
  allowed: "完成",
  disallowed: "未完成",
};

function describeArrivals(arrivals: readonly boolean[]): string {
  const arrivedTarget = arrivals.indexOf(true);
  return arrivedTarget === -1
    ? `${arrivals.length}人とも着いていない`
    : `着いたのは${getHakoiriMusumeTargetMark(arrivedTarget, arrivals.length)}だけ`;
}

/** 言葉を入れ替えても周りが動かないよう、出しうる言葉を重ねて置く。 */
export function ExampleCaption(props: ExampleCaptionProps) {
  switch (props.kind) {
    case "verdict": {
      const { answer, labels } = props;
      return (
        <HowToPlayCaptionLayers
          layers={[
            {
              id: "untried",
              shown: answer !== "done",
              content: (
                <HowToPlayVerdict
                  verdict={answer === "disallowed" ? "disallowed" : "allowed"}
                  labels={labels}
                />
              ),
            },
            {
              id: "done",
              shown: answer === "done",
              content: (
                <HowToPlayVerdict
                  verdict="allowed"
                  labels={{
                    allowed: labels.done,
                    disallowed: labels.disallowed,
                  }}
                />
              ),
            },
          ]}
        />
      );
    }
    case "event": {
      const { answer, labels } = props;
      return (
        <HowToPlayCaptionLayers
          layers={(["allowed", "done"] as const).map((layer) => ({
            id: layer,
            shown: (answer === "done") === (layer === "done"),
            content: (
              <HowToPlayVerdictLine>{labels[layer]}</HowToPlayVerdictLine>
            ),
          }))}
        />
      );
    }
    case "arrivals": {
      const completed = props.arrivals.every((arrived) => arrived);
      return (
        <HowToPlayVerdict
          verdict={completed ? "allowed" : "incomplete"}
          labels={arrivalLabels}
          ruleReason={completed ? undefined : describeArrivals(props.arrivals)}
        />
      );
    }
  }
}
