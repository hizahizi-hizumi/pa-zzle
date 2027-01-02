import { useRef, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";
import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { interpretHolePress } from "@/games/rope-untangle/puzzle/hole-press";
import { isRopeUntangleCleared } from "@/games/rope-untangle/puzzle/rules";
import {
  moveRopeUntangleFigure,
  type RopeUntangleHowToPlayExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/HowToPlayFigure";

type TouchableExampleProps = {
  example: RopeUntangleHowToPlayExample;
  /** 全部ほどけたかを、例の下に添える。 */
  judged?: boolean;
};

const solvedLabels = { allowed: "完成", disallowed: "未完成" };

export function TouchableExample({
  example,
  judged = false,
}: TouchableExampleProps) {
  const [figure, setFigure] = useState(example.figure);
  const [selectedHole, setSelectedHole] = useState<number | null>(null);
  const [blockNotice, setBlockNotice] =
    useState<RopeUntangleBlockNotice | null>(null);
  /** 手がかりのとおりに操作した数。手がかりから外れたら `null`。 */
  const [followedHintCount, setFollowedHintCount] = useState<number | null>(0);
  const nextNoticeIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  function followHints(...holes: readonly number[]): void {
    setFollowedHintCount((count) =>
      count !== null &&
      holes.every((hole, index) => example.hintHoles[count + index] === hole)
        ? count + holes.length
        : null,
    );
    reportChange(true);
  }

  /** 手がかりのとおりに選んだ端の選びを外したら、手がかりをその端へ戻す。 */
  function releaseSelection(): void {
    setSelectedHole(null);
    setFollowedHintCount((count) =>
      count !== null &&
      selectedHole !== null &&
      example.hintHoles[count - 1] === selectedHole
        ? count - 1
        : count,
    );
  }

  function moveEnd(fromHole: number, toHole: number): void {
    const moved: RopeUntangleArrangement = moveRopeUntangleFigure(figure, [
      fromHole,
      toHole,
    ]);
    setFigure(moved);
    setSelectedHole(null);
    setBlockNotice(null);
  }

  function handlePressHole(hole: number): void {
    const press = interpretHolePress(
      figure.board,
      figure.ropes,
      selectedHole,
      hole,
    );
    switch (press.type) {
      case "ignored":
        return;
      case "deselected":
        releaseSelection();
        return;
      case "selected":
        setSelectedHole(hole);
        setBlockNotice(null);
        break;
      case "blocked":
        nextNoticeIdRef.current += 1;
        setSelectedHole(null);
        setBlockNotice({
          id: nextNoticeIdRef.current,
          hole,
          block: press.block,
        });
        break;
      case "move-requested":
        moveEnd(press.fromHole, hole);
        break;
    }
    followHints(hole);
  }

  function handleDropEnd(fromHole: number, toHole: number | null): void {
    if (toHole === null || toHole === fromHole) {
      releaseSelection();
      return;
    }
    moveEnd(fromHole, toHole);
    followHints(...(selectedHole === fromHole ? [toHole] : [fromHole, toHole]));
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          figure={figure}
          size="example"
          hintHole={
            followedHintCount === null
              ? null
              : (example.hintHoles[followedHintCount] ?? null)
          }
          input={{
            selectedHole,
            blockNotice,
            onPressHole: handlePressHole,
            onDropEnd: handleDropEnd,
            onReleaseSelection: releaseSelection,
          }}
        />
      }
      caption={
        judged ? (
          <HowToPlayVerdict
            verdict={
              isRopeUntangleCleared(figure.ropes) ? "allowed" : "incomplete"
            }
            labels={solvedLabels}
          />
        ) : undefined
      }
    />
  );
}
