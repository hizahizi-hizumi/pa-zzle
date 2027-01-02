import {
  type HowToPlayCaptionLayer,
  HowToPlayCaptionLayers,
} from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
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
  /** 重なりが残る間に例の下へ添える物。端ごとに動かせるかの印の凡例か、まだ完成していないこと。 */
  caption?: "marks" | "unfinished";
};

const endLabels = { allowed: "動かせる", disallowed: "動かせない" };

function listCaptionLayers(
  caption: TouchableExampleProps["caption"],
  endVerdicts: RopeUntangleEndVerdicts,
  solved: boolean,
): HowToPlayCaptionLayer[] {
  const verdicts = [...endVerdicts.values()];
  // 教えることの手がかりから外れても、全部ほどけたら本番と同じく盤が終わるので、どの例でもそのことを言う。
  const solvedLayer = {
    id: "solved",
    shown: solved,
    content: (
      <HowToPlayVerdictLine mark={<HowToPlayVerdictMark verdict="allowed" />}>
        完成
      </HowToPlayVerdictLine>
    ),
  };
  switch (caption) {
    case "marks":
      return [
        {
          id: "marks",
          shown: !solved,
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
        solvedLayer,
      ];
    case "unfinished":
      return [
        {
          id: "unfinished",
          shown: !solved,
          content: <span className="text-muted-foreground">途中</span>,
        },
        solvedLayer,
      ];
    default:
      return [solvedLayer];
  }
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
      caption={
        <HowToPlayCaptionLayers
          layers={listCaptionLayers(caption, endVerdicts, solved)}
        />
      }
    />
  );
}
