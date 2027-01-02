import type { ReactNode } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import {
  findExampleHint,
  judgeExampleEnds,
  type RopeUntangleEndVerdicts,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/example-state";
import type { RopeUntangleHowToPlayExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/TouchableExample/use-touchable-example";

type TouchableExampleProps = {
  example: RopeUntangleHowToPlayExample;
  /** 例の下へ添える物。端ごとに動かせるかの印の凡例か、完成までの途中であること。 */
  caption?: "marks" | "progress";
};

const endLabels = { allowed: "動かせる", disallowed: "動かせない" };
const solvedLabels = { allowed: "完成", disallowed: "完成していない" };

function renderCaption(
  caption: TouchableExampleProps["caption"],
  endVerdicts: RopeUntangleEndVerdicts,
  solved: boolean,
): ReactNode {
  if (caption === "progress") {
    return (
      <HowToPlayVerdict
        verdict={solved ? "allowed" : "incomplete"}
        labels={solvedLabels}
      />
    );
  }
  const verdicts = [...endVerdicts.values()];
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "marks",
          shown: caption === "marks" && !solved,
          content: (
            <HowToPlayMarkLegend
              labels={endLabels}
              shownMarks={{
                allowed: verdicts.includes("allowed"),
                disallowed: verdicts.includes("disallowed"),
              }}
            />
          ),
        },
        // 教えることの手がかりから外れても、全部ほどけたら本番と同じく盤が終わるので、どの例でもそのことを言う。
        {
          id: "solved",
          shown: solved,
          content: <HowToPlayVerdict verdict="allowed" labels={solvedLabels} />,
        },
      ]}
    />
  );
}

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const {
    state,
    pressHole,
    dropEnd,
    releaseSelection,
    completeClearAnimation,
  } = useTouchableExample(example);
  const { session, progress, selectedHole, notice } = state.play;
  const endVerdicts = judgeExampleEnds(state);
  const solved = session.status === "cleared";

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={{ board: session.problem.board, ropes: session.puzzleState }}
          size="example"
          hint={findExampleHint(example, state)}
          endVerdicts={caption === "marks" ? endVerdicts : undefined}
          clearing={progress === "clearing"}
          onClearAnimationComplete={completeClearAnimation}
          input={
            solved
              ? undefined
              : {
                  selectedHole,
                  blockNotice: notice?.type === "blocked" ? notice : null,
                  onPressHole: pressHole,
                  onDropEnd: dropEnd,
                  onReleaseSelection: releaseSelection,
                }
          }
        />
      }
      caption={renderCaption(caption, endVerdicts, solved)}
    />
  );
}
