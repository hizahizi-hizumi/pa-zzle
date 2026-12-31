import { useMemo } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { TutorialCue } from "@/components/TutorialCue";
import { UndoButton } from "@/components/UndoButton";
import { listTsumeShogiShownMoves } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  getTsumeShogiHand,
  listTsumeShogiBoardPieces,
  type TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  getTsumeShogiSessionPhase,
  type TsumeShogiSessionTurn,
} from "@/games/tsume-shogi/session/session";
import type {
  TsumeShogiTutorialAction,
  TsumeShogiTutorialBoardState,
  TsumeShogiTutorialMark,
} from "@/games/tsume-shogi/tutorial/tutorial";
import { TsumeShogiBoard } from "@/games/tsume-shogi/ui/board/TsumeShogiBoard";
import {
  TSUME_SHOGI_TUTORIAL_RANK_COUNT,
  TsumeShogiBoardGroup,
} from "@/games/tsume-shogi/ui/TsumeShogiBoardGroup";
import {
  TsumeShogiHand,
  type TsumeShogiHandAvailability,
} from "@/games/tsume-shogi/ui/TsumeShogiHand";
import { TsumeShogiPlayStatus } from "@/games/tsume-shogi/ui/TsumeShogiPlayStatus";

type TsumeShogiTutorialBoardProps = {
  state: TsumeShogiTutorialBoardState;
  goalShown: boolean;
  clearing: boolean;
  mated: boolean;
  acceptsInput: boolean;
  solving: boolean;
  waitingForReply: boolean;
  mark: TsumeShogiTutorialMark | null;
  recallId: number | null;
  restoredTurn: TsumeShogiSessionTurn | null;
  spotlitSquares: readonly TsumeShogiSquare[] | null;
  canUndo: boolean;
  onAction: (action: TsumeShogiTutorialAction) => void;
  onClearAnimationComplete: () => void;
};

export function TsumeShogiTutorialBoard({
  state,
  goalShown,
  clearing,
  mated,
  acceptsInput,
  solving,
  waitingForReply,
  mark,
  recallId,
  restoredTurn,
  spotlitSquares,
  canUndo,
  onAction,
  onClearAnimationComplete,
}: TsumeShogiTutorialBoardProps) {
  const sessionPhase = getTsumeShogiSessionPhase(state);
  const lastTurn = state.turns.at(-1);
  const positionBeforeLastTurn =
    state.turns.at(-2)?.positionAfterDefense ?? state.problem.initialPosition;
  // 参照が替わると応手の駒を動かし直すので、同じ手の間は保つ。
  const shownMoves = useMemo(
    () =>
      listTsumeShogiShownMoves(
        lastTurn,
        positionBeforeLastTurn,
        state.defenderReplyPending,
      ),
    [lastTurn, positionBeforeLastTurn, state.defenderReplyPending],
  );
  const handAvailability: TsumeShogiHandAvailability = acceptsInput
    ? "available"
    : waitingForReply || mated
      ? "waiting"
      : "unavailable";
  const selectedHandPieceType =
    state.selection?.type === "hand" ? state.selection.pieceType : null;

  return (
    <BoardClearAnimation
      active={clearing}
      cleared={mated && !goalShown}
      onComplete={onClearAnimationComplete}
    >
      <TsumeShogiBoardGroup
        context="tutorial"
        board={
          <TsumeShogiBoard
            boardPieces={listTsumeShogiBoardPieces(state.puzzleState)}
            selection={state.selection}
            shownMoves={shownMoves}
            shownMovesRestored={
              goalShown || (lastTurn !== undefined && lastTurn === restoredTurn)
            }
            promotionChoice={state.promotionChoice}
            rejection={state.rejection}
            mated={mated}
            interactionDisabled={!acceptsInput}
            tutorialMark={
              mark?.type === "square" ? { square: mark.square, recallId } : null
            }
            spotlitSquares={spotlitSquares}
            shownRankCount={TSUME_SHOGI_TUTORIAL_RANK_COUNT}
            onSelectSquare={(square) => onAction({ type: "square", square })}
            onChoosePromotion={(promote) =>
              onAction({ type: "promotion", promote })
            }
          />
        }
        hand={
          <TsumeShogiHand
            hand={getTsumeShogiHand(state.puzzleState, "attacker")}
            selectedPieceType={selectedHandPieceType}
            availability={handAvailability}
            rejection={state.rejection}
            leadingAction={
              !goalShown && (
                <span className="relative flex rounded-full">
                  <UndoButton
                    disabled={!solving || !canUndo}
                    onUndo={() => onAction({ type: "undo" })}
                  />
                  {mark?.type === "undo" && (
                    <TutorialCue kind="mark" recallId={recallId} />
                  )}
                </span>
              )
            }
            tutorialMark={
              mark?.type === "hand"
                ? { pieceType: mark.pieceType, recallId }
                : null
            }
            onSelectHandPiece={(pieceType) =>
              onAction({ type: "hand", pieceType })
            }
          />
        }
        statusBelowKomadai={
          <TsumeShogiPlayStatus
            layout="row"
            phase={goalShown ? "cleared" : sessionPhase}
            shownMoves={goalShown ? [] : shownMoves}
            precedingMoveTo={state.turns.at(-2)?.defenderMove?.to ?? null}
          />
        }
      />
    </BoardClearAnimation>
  );
}
