import {
  createProblemId,
  type ProblemIdentity,
} from "@pa-zzle/shared/problem-id";
import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { useGameNavigation } from "@/app/game-integration/game-navigation";
import {
  type InternalDiagnosticsDialog,
  useInternalDiagnosticsDialog,
} from "@/app/game-integration/internal-diagnostics-dialog";
import { usePlayScreenMusicState } from "@/app/game-integration/play-screen-music-state";
import { useResultRewardSound } from "@/app/game-integration/result-reward-sound";
import { unreadablePlayNotice } from "@/app/game-integration/unreadable-play-notice";
import { openGameGuide } from "@/app/navigation/game-guide-navigation";
import { useRecordResultNavigation } from "@/app/navigation/record-result-navigation";
import { usePlayAttemptRecord } from "@/features/records/hooks/use-play-attempt-record";
import { useSavePlayRecord } from "@/features/records/hooks/use-save-play-record";
import { useSettledPlayEnd } from "@/features/records/hooks/use-settled-play-end";
import {
  getPlayRecordMetricValue,
  PLAY_SCORE_METRIC_ID,
  type PlayRecordDefinition,
} from "@/features/records/play-record-definition";
import { createResultRecordFeedback } from "@/features/records/ui/result-record-feedback";
import { SettingsDialog } from "@/features/settings/SettingsDialog";
import type { GamePlay, GamePlayScreenProps } from "@/games/play";
import { replacesUnreadablePlay } from "@/games/play-state-persistence";
import type { PlayScore, ScoreItem } from "@/games/score";
import type { SessionTiming } from "@/games/session";

type PausableSession = Pick<SessionTiming, "pausedMs">;

type ScoredResult = {
  elapsedMs: number;
  score: Pick<PlayScore<ScoreItem>, "total">;
};

export type CompletedGamePlay<Difficulty, Identity, Result> = {
  difficulty: Difficulty;
  problemIdentity: Identity;
  startedAt: number;
  completedAt: number;
  result: Result;
};

type PlayableGameSource<
  Difficulty extends string,
  Identity extends ProblemIdentity,
  Session extends PausableSession,
  Result extends ScoredResult,
  Snapshot,
> = {
  game: GameCatalogEntry;
  play: GamePlay<Difficulty, Identity, Session, Result>;
  playRecordDefinition: PlayRecordDefinition;
  /** 記録を作り直さないよう、描画ごとに作り直さない関数を渡す。 */
  createPlayRecord: (
    completed: CompletedGamePlay<Difficulty, Identity, Result>,
  ) => PlayRecord;
  createPlayAttemptProgress: (
    session: Session,
    abandonedAt: number,
  ) => PlayAttemptProgress;
  createDiagnosticSnapshot: (buildRevision: string | null) => Snapshot | null;
};

export type PlayableGame<Difficulty, Result, Snapshot> = {
  screenProps: GamePlayScreenProps<Difficulty, Result>;
  diagnostics: InternalDiagnosticsDialog<Snapshot>;
};

export function usePlayableGame<
  Difficulty extends string,
  Identity extends ProblemIdentity,
  Session extends PausableSession,
  Result extends ScoredResult,
  Snapshot,
>({
  game,
  play,
  playRecordDefinition,
  createPlayRecord,
  createPlayAttemptProgress,
  createDiagnosticSnapshot,
}: PlayableGameSource<
  Difficulty,
  Identity,
  Session,
  Result,
  Snapshot
>): PlayableGame<Difficulty, Result, Snapshot> {
  const { difficulty, problemIdentity, startedAt, completedAt, result } = play;
  const { pausedMs = 0 } = play.session;
  const endedAt = useSettledPlayEnd(
    { gameId: playRecordDefinition.gameId, startedAt, pausedMs },
    completedAt,
  );
  const playRecord = useMemo(
    () =>
      result !== null && endedAt !== null
        ? createPlayRecord({
            difficulty,
            problemIdentity,
            startedAt,
            completedAt: endedAt,
            result:
              endedAt === completedAt
                ? result
                : { ...result, elapsedMs: endedAt - startedAt - pausedMs },
          })
        : null,
    [
      createPlayRecord,
      difficulty,
      problemIdentity,
      startedAt,
      pausedMs,
      completedAt,
      endedAt,
      result,
    ],
  );
  const recordOutcome = useSavePlayRecord(playRecord, playRecordDefinition);
  const navigatesToRecordResult = useRecordResultNavigation(
    play.progress === "result",
    playRecord,
    recordOutcome,
  );
  // 端末の時計が戻ったプレイでは、`result` の点が直す前の時間で付いている。
  const recordedScore =
    playRecord &&
    getPlayRecordMetricValue(
      playRecord,
      playRecordDefinition,
      PLAY_SCORE_METRIC_ID,
    );
  useResultRewardSound(
    play.progress,
    recordedScore ?? result?.score.total ?? null,
  );
  usePlayScreenMusicState(
    play.progress,
    play.progress === "result" && result !== null && !navigatesToRecordResult,
  );
  usePlayAttemptRecord({
    gameId: playRecordDefinition.gameId,
    startedAt,
    start: { difficulty, problemIdentity },
    finished: completedAt !== null,
    getProgress(abandonedAt) {
      return createPlayAttemptProgress(play.session, abandonedAt);
    },
  });
  const { session } = play;
  useEffect(() => {
    if (!replacesUnreadablePlay(session)) return;
    unreadablePlayNotice.show();
    return () => unreadablePlayNotice.dismiss();
  }, [session]);
  const navigation = useGameNavigation(game);
  const navigate = useNavigate();
  const location = useLocation();
  const diagnostics = useInternalDiagnosticsDialog(createDiagnosticSnapshot);

  return {
    screenProps: {
      difficulty,
      progress: play.progress,
      elapsedMs: play.elapsedMs,
      result: navigatesToRecordResult ? null : result,
      recordFeedback: createResultRecordFeedback(
        recordOutcome,
        game.playRecordDisplay,
      ),
      onReplay: play.replay,
      onClearAnimationComplete: play.completeClearAnimation,
      onStartNewProblem() {
        navigation.startNewProblem(
          difficulty,
          createProblemId(problemIdentity),
          { replacesHistory: true },
        );
      },
      onOpenGameHome() {
        navigation.openGameHome(createProblemId(problemIdentity), {
          replacesHistory: true,
        });
      },
      onBackToAppHome: navigation.backToAppHome,
      onOpenHowToPlay() {
        openGameGuide(
          navigate,
          game.id,
          "how-to",
          location.pathname + location.search,
        );
      },
      onOpenDiagnostics: diagnostics.open,
      renderSettingsDialog({ open, onClose }) {
        return (
          <SettingsDialog
            open={open}
            onOpenChange={(next) => {
              if (!next) onClose();
            }}
            initialGameId={game.id}
          />
        );
      },
    },
    diagnostics,
  };
}
