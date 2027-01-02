import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { RopeUntangleBoardPlayState } from "@/games/rope-untangle/play/board-play-state";
import {
  findRopeAtHole,
  listRopeUntangleHoles,
} from "@/games/rope-untangle/puzzle/board";
import {
  findRopeEndBlock,
  isRopeUntangleCleared,
} from "@/games/rope-untangle/puzzle/rules";
import type { RopeUntangleHowToPlayExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import {
  type HowToPlayEndVerdicts,
  HowToPlayFigure,
  type HowToPlayFigureHint,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/TouchableExample/use-touchable-example";

type TouchableExampleProps = {
  example: RopeUntangleHowToPlayExample;
  /** 端ごとに動かせるかの印を付けるか、全部ほどけたかの判定を例の下に添える。 */
  caption?: "marks" | "solved";
};

const endLabels = { allowed: "動かせる", disallowed: "動かせない" };
const solvedLabels = { allowed: "完成", disallowed: "未完成" };

function judgeEnds({
  session: { problem, puzzleState },
}: RopeUntangleBoardPlayState): HowToPlayEndVerdicts {
  return new Map(
    listRopeUntangleHoles(problem.board)
      .filter((hole) => findRopeAtHole(puzzleState, hole) !== null)
      .map((hole) => [
        hole,
        findRopeEndBlock(problem.board, puzzleState, hole) === null
          ? "allowed"
          : "disallowed",
      ]),
  );
}

function findHint(
  { hint }: RopeUntangleHowToPlayExample,
  followedCount: number | null,
): HowToPlayFigureHint | null {
  if (followedCount === null) {
    return null;
  }
  if (hint.gesture === "carry") {
    return { type: "carry", move: hint.move };
  }
  const hole = hint.holes[followedCount];
  return hole === undefined ? null : { type: "press", hole };
}

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const {
    play,
    followedHintCount,
    pressHole,
    dropEnd,
    releaseSelection,
    completeClearAnimation,
  } = useTouchableExample(example);
  const { session, progress, selectedHole, notice } = play;
  const ropes = session.puzzleState;
  const endVerdicts =
    caption === "marks" && progress === "playing" ? judgeEnds(play) : undefined;

  function renderCaption(): ReactNode {
    if (caption === "solved") {
      return (
        <HowToPlayVerdict
          verdict={isRopeUntangleCleared(ropes) ? "allowed" : "incomplete"}
          labels={solvedLabels}
        />
      );
    }
    if (caption === "marks") {
      const verdicts = [...(endVerdicts?.values() ?? [])];
      return (
        <HowToPlayMarkLegend
          labels={endLabels}
          shownMarks={{
            allowed: verdicts.includes("allowed"),
            disallowed: verdicts.includes("disallowed"),
          }}
        />
      );
    }
    return undefined;
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={{ board: session.problem.board, ropes }}
          size="example"
          hint={findHint(example, followedHintCount)}
          endVerdicts={endVerdicts}
          clearing={progress === "clearing"}
          onClearAnimationComplete={completeClearAnimation}
          input={
            progress === "playing"
              ? {
                  selectedHole,
                  blockNotice: notice?.type === "blocked" ? notice : null,
                  onPressHole: pressHole,
                  onDropEnd: dropEnd,
                  onReleaseSelection: releaseSelection,
                }
              : undefined
          }
        />
      }
      caption={renderCaption()}
    />
  );
}
