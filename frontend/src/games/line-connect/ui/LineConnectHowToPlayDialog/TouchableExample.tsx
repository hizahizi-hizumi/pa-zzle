import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import type { LineConnectTouchScrollLock } from "@/games/line-connect/ui/board/LineConnectBoard";
import {
  type LineConnectExampleBoard,
  type LineConnectExampleCandidate,
  listLineConnectExampleCandidates,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";
import type { LineConnectHowToPlayExample } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { ConnectCaption } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/TouchableExample/ConnectCaption";
import { CoverageCaption } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/TouchableExample/CoverageCaption";
import { CrossingCaption } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/TouchableExample/CrossingCaption";
import { HowToPlayBoard } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/TouchableExample/HowToPlayBoard";
import { useTouchableExample } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/use-touchable-example";

/** 例の下で言うこと。`connect` は線の先の隣の丸につなげるか、`coverage` は全部のマスが埋まったか、`crossing` は線が切れたか。 */
export type TouchableExampleCaption = "connect" | "coverage" | "crossing";

type TouchableExampleProps = {
  example: LineConnectHowToPlayExample;
  caption?: TouchableExampleCaption;
  touchScrollLock?: LineConnectTouchScrollLock;
};

function renderCaption(
  caption: TouchableExampleCaption,
  example: LineConnectExampleBoard,
  candidates: readonly LineConnectExampleCandidate[],
): ReactNode {
  switch (caption) {
    case "connect":
      return <ConnectCaption example={example} candidates={candidates} />;
    case "coverage":
      return <CoverageCaption example={example} />;
    case "crossing":
      return <CrossingCaption example={example} />;
  }
}

export function TouchableExample({
  example,
  caption,
  touchScrollLock = "threads",
}: TouchableExampleProps) {
  const touchable = useTouchableExample(example);
  const candidates =
    caption === "connect"
      ? listLineConnectExampleCandidates(touchable.example)
      : [];
  return (
    <HowToPlayExample
      figure={
        <HowToPlayBoard
          touchable={touchable}
          candidates={candidates}
          touchScrollLock={touchScrollLock}
        />
      }
      caption={
        caption === undefined
          ? undefined
          : renderCaption(caption, touchable.example, candidates)
      }
    />
  );
}
