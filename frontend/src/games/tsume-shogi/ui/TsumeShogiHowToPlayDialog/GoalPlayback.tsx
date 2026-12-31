import { type CSSProperties, useCallback, useEffect, useState } from "react";

import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  chooseTsumeShogiSessionPromotion,
  createTsumeShogiSession,
  playTsumeShogiSessionDefenderReply,
  type TsumeShogiSession,
  tapTsumeShogiSessionHand,
  tapTsumeShogiSessionSquare,
} from "@/games/tsume-shogi/session/session";
import { TsumeShogiHand } from "@/games/tsume-shogi/ui/TsumeShogiHand";
import { goalFigure } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-boards";
import { tsumeShogiFigureSceneAttributes } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-scene";
import { tsumeShogiFigureSquareClassName } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/figure-size";
import {
  HowToPlayBoard,
  TSUME_SHOGI_FIGURE_LABELED_FRAME_MAX_PX,
  tsumeShogiFigureFrameWidths,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/HowToPlayBoard";
import { useTsumeShogiExampleView } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/use-tsume-shogi-example-view";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const GOAL_START_HOLD_MS = 1000;

const GOAL_SELECT_HOLD_MS = 600;

const GOAL_REPLY_HOLD_MS = 800;

function listGoalFrames(): { session: TsumeShogiSession; holdMs: number }[] {
  const { problem } = goalFigure;
  const [rookMove, kingReply, goldDrop] = problem.mainLine;
  if (
    rookMove?.kind !== "board" ||
    kingReply === undefined ||
    goldDrop?.kind !== "drop"
  ) {
    throw new Error(
      "ゴールの盤面の作意が、飛を動かし・玉が逃げ・金を打つ形ではありません",
    );
  }
  const start = createTsumeShogiSession(problem, 0);
  const rookSelected = tapTsumeShogiSessionSquare(start, rookMove.from, 0);
  const promotionOffered = tapTsumeShogiSessionSquare(
    rookSelected,
    rookMove.to,
    0,
  );
  const rookMoved = chooseTsumeShogiSessionPromotion(
    promotionOffered,
    rookMove.promote,
    0,
  );
  const kingEscaped = playTsumeShogiSessionDefenderReply(rookMoved);
  const goldSelected = tapTsumeShogiSessionHand(
    kingEscaped,
    goldDrop.pieceType,
  );
  const mated = tapTsumeShogiSessionSquare(goldSelected, goldDrop.to, 0);
  return [
    { session: start, holdMs: GOAL_START_HOLD_MS },
    { session: rookSelected, holdMs: GOAL_SELECT_HOLD_MS },
    { session: promotionOffered, holdMs: GOAL_SELECT_HOLD_MS },
    { session: rookMoved, holdMs: TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS },
    { session: kingEscaped, holdMs: GOAL_REPLY_HOLD_MS },
    { session: goldSelected, holdMs: GOAL_SELECT_HOLD_MS },
    { session: mated, holdMs: 0 },
  ];
}

const goalFrames = listGoalFrames();
const lastStep = goalFrames.length - 1;

/**
 * 升の幅。盤と駒台は、周りに余白のある地の面に載せる。スマートフォンでは、例の升から余白の分だけ狭める。PC では、置き場所の幅に盤（5筋と淡く消える半升と縁）と余白が収まり、
 * 高さに盤（4段と淡く消える半段と縁）・駒台・余白・見せ直すボタンの段・遊び方の層が下に置くボタンの段が収まる大きさにし、例の升より大きくしない。
 */
const goalSquareClassName =
  "[--tsume-shogi-figure-square:min(3.75rem,calc((100vw-3.25rem-2*var(--tsume-shogi-goal-padding))/5.5))] lg:[--tsume-shogi-figure-square:min(4rem,calc((100cqw-2*var(--tsume-shogi-goal-padding)-var(--tsume-shogi-goal-frame))/5.5),calc((100cqh-2*var(--tsume-shogi-goal-padding)-var(--tsume-shogi-goal-replay-row)-var(--how-to-play-goal-below,0px)-var(--komadai-height)-4px-var(--tsume-shogi-goal-frame))*352/386/4.5))]";

const goalSizeStyle = {
  ...tsumeShogiFigureSceneAttributes.style,
  "--tsume-shogi-goal-replay-row": `${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px`,
  "--tsume-shogi-goal-padding": "0.5rem",
  "--tsume-shogi-goal-frame": `${TSUME_SHOGI_FIGURE_LABELED_FRAME_MAX_PX}px`,
} as CSSProperties;

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [step, setStep] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const [settled, setSettled] = useState(false);
  const skipToGoal = useCallback(() => {
    setStep(lastStep);
    setSkipped(true);
    setSettled(true);
  }, []);
  // 詰みの演出は、受け取る関数が替わると始め直すので、同じ関数を渡し続ける。
  const finishClearing = useCallback(() => setSettled(true), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled || skipped) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(window.setTimeout(skipToGoal, GOAL_START_HOLD_MS));
    } else {
      let elapsed = 0;
      for (let next = 1; next <= lastStep; next += 1) {
        elapsed += goalFrames[next - 1]?.holdMs ?? 0;
        timers.push(window.setTimeout(() => setStep(next), elapsed));
      }
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled, skipped, skipToGoal]);

  function replay() {
    setStep(0);
    setSkipped(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  const session = goalFrames[step]?.session ?? goalFrames[0]!.session;
  const view = useTsumeShogiExampleView(session);
  const mated = session.status === "cleared";

  return (
    <div
      className={cn(
        "flex",
        tsumeShogiFigureSquareClassName,
        goalSquareClassName,
      )}
      {...tsumeShogiFigureSceneAttributes}
      style={goalSizeStyle}
    >
      <HowToPlayGoalFrame
        board={
          <div
            role="img"
            aria-label="ゴールの盤面"
            className="p-(--tsume-shogi-goal-padding)"
          >
            <BoardClearAnimation
              active={mated && !settled}
              cleared={mated}
              onComplete={finishClearing}
            >
              <div inert className="inline-flex flex-col gap-1">
                <HowToPlayBoard
                  // 見せ直すたびに盤面を作り直し、指した駒の動きを始まりから見せる。
                  key={playCount}
                  crop={goalFigure.crop}
                  coordinates
                  boardPieces={view.boardPieces}
                  selection={session.selection}
                  shownMoves={view.shownMoves}
                  shownMovesRestored={skipped}
                  promotionChoice={session.promotionChoice}
                  rejection={null}
                  mated={mated}
                />
                <div
                  data-clear="vanish"
                  className="h-(--komadai-height) group-data-cleared/clear:opacity-0"
                  style={{ paddingRight: tsumeShogiFigureFrameWidths.labeled }}
                >
                  <TsumeShogiHand
                    hand={view.attackerHand}
                    selectedPieceType={
                      session.selection?.type === "hand"
                        ? session.selection.pieceType
                        : null
                    }
                    availability="available"
                    rejection={null}
                    onSelectHandPiece={ignoreHandPiece}
                  />
                </div>
              </div>
            </BoardClearAnimation>
          </div>
        }
        skippable={!settled}
        skipLabel="詰んだ姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

function ignoreHandPiece() {}

export const _private = {
  goalFrames,
  GOAL_START_HOLD_MS,
};
