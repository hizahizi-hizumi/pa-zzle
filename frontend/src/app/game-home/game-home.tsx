import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  GameHomeScreenInitialStateProps,
  GameHomeScreenProps,
} from "@/app/game-home/GameHomeScreen";
import {
  type GameCatalogEntry,
  toZukanGameSource,
} from "@/app/game-integration/game-catalog-entry";
import { openRecordProblemPlay } from "@/app/game-integration/game-navigation";
import { useRequestedProblemId } from "@/app/navigation/problem-id-query";
import { openSettingsPanel } from "@/app/navigation/settings-navigation";
import {
  selectAnyRandomProblemId,
  selectRandomProblemId,
} from "@/features/random-play/random-problem-selection";
import { randomProblemUnavailable } from "@/features/random-play/random-problem-unavailable";
import { usePlayHistoryImport } from "@/features/records/hooks/use-play-history-import";
import { usePlayRecords } from "@/features/records/hooks/use-play-records";
import {
  readPlayAttemptsSnapshot,
  subscribePlayAttempts,
} from "@/features/records/read-play-history";
import {
  getPlayHistoryImportCount,
  isPlayHistoryIncomplete,
  subscribeRecordSyncStatus,
} from "@/features/records/read-record-sync-status";
import {
  deriveGameZukan,
  type GameZukan,
  type ZukanProblem,
} from "@/features/zukan/zukan-collection";
import {
  findZukanChanges,
  listUnchangedZukanDifficulties,
  listZukanViewedStatuses,
  type ZukanViewedStatuses,
} from "@/features/zukan/zukan-last-viewed";
import {
  readZukanLastViewed,
  writeZukanLastViewed,
} from "@/features/zukan/zukan-viewed-history";
import type { DifficultyLevel } from "@/games/difficulty";
import { useNavigate } from "@/router";

export type GameHome = {
  screenProps: Omit<GameHomeScreenProps, keyof GameHomeScreenInitialStateProps>;
};

type ZukanViewed = { gameId: string; statuses: ZukanViewedStatuses };

export function useGameHome(game: GameCatalogEntry): GameHome {
  const { records, importCount } = usePlayRecords();
  const isHistoryIncomplete = useSyncExternalStore(
    subscribeRecordSyncStatus,
    isPlayHistoryIncomplete,
  );
  // 開いたときの変化を求めるよう、見たレベルを保存する前に前回の状態を読んでおく。別のゲームのホームへ移ったら読み直す。
  const [lastViewed, setLastViewed] = useState(() => ({
    gameId: game.id,
    statuses: readZukanLastViewed(game.id),
  }));
  const firstSaved = useRef<ZukanViewed | null>(null);
  const [heldZukan, setHeldZukan] = useState<GameZukan | null>(null);
  if (lastViewed.gameId !== game.id) {
    setLastViewed({ gameId: game.id, statuses: readZukanLastViewed(game.id) });
    setHeldZukan(null);
  }
  // 直前のプレイ画面の離脱は、この画面を描画したあとに保存されるので、保存へ追従する。
  const attempts = useSyncExternalStore(
    subscribePlayAttempts,
    readPlayAttemptsSnapshot,
  );
  const requestedProblemId = useRequestedProblemId();
  const navigate = useNavigate();
  const zukan = useMemo(
    () => deriveGameZukan(toZukanGameSource(game), records, attempts),
    [game, records, attempts],
  );
  usePlayHistoryImport(() => setHeldZukan((held) => held ?? zukan));
  const zukanBeforeImport = heldZukan ?? zukan;
  const changes = useMemo(
    () => findZukanChanges(zukanBeforeImport, lastViewed.statuses),
    [zukanBeforeImport, lastViewed],
  );
  // 画面は、難易度を選ぶまで `latestPlayedDifficulty` から開く難易度を求め直す。
  const shownZukan = useMemo(
    () => ({
      ...zukan,
      latestPlayedDifficulty: zukanBeforeImport.latestPlayedDifficulty,
    }),
    [zukan, zukanBeforeImport],
  );

  useEffect(() => {
    // 取り込んだ分をまだ描いていない図鑑を保存すると、後で描いた分が変化になる。
    if (isHistoryIncomplete || importCount !== getPlayHistoryImportCount()) {
      return;
    }
    const saved =
      firstSaved.current?.gameId === game.id
        ? firstSaved.current.statuses
        : null;
    // `changes` は取り込む前の図鑑から求めているので、今の図鑑から求め直す。
    const unseenChanges = findZukanChanges(zukan, {
      // 前回の状態が無い難易度では、開いてから初めに保存した状態からの変化を残す。
      ...saved,
      ...lastViewed.statuses,
    });
    const viewed = listZukanViewedStatuses(
      zukan,
      listUnchangedZukanDifficulties(zukan, unseenChanges),
    );
    writeZukanLastViewed(game.id, viewed);
    if (saved === null) {
      firstSaved.current = { gameId: game.id, statuses: viewed };
    }
  }, [game.id, zukan, lastViewed, isHistoryIncomplete, importCount]);

  const handleLevelChangesShown = useCallback(
    (difficulty: DifficultyLevel) => {
      writeZukanLastViewed(
        game.id,
        listZukanViewedStatuses(zukanBeforeImport, [difficulty]),
      );
    },
    [game.id, zukanBeforeImport],
  );

  const describeProblem = useCallback(
    ({ difficulty, problemId }: ZukanProblem) =>
      game.describePoolProblem(difficulty, problemId),
    [game],
  );

  const findProblemFeatureValues = useCallback(
    ({ difficulty, problemId }: ZukanProblem) =>
      game.problemFeatureFilter.findPoolProblemValues(difficulty, problemId),
    [game],
  );

  return {
    screenProps: {
      gameId: game.id,
      gameTitle: game.name,
      pictogram: game.pictogram,
      silhouette: game.silhouette,
      zukan: shownZukan,
      changes,
      onLevelChangesShown: handleLevelChangesShown,
      initialSelectedProblemId: requestedProblemId,
      pickRandomProblemId(difficulty) {
        const problemId = selectRandomProblemId(
          toZukanGameSource(game),
          difficulty,
        );
        if (problemId === null) {
          const anyProblemId = selectAnyRandomProblemId(
            toZukanGameSource(game),
            difficulty,
          );
          randomProblemUnavailable.show({
            gameId: game.id,
            avoidsCurrentProblem: false,
            onPlayAny:
              anyProblemId === null
                ? undefined
                : () =>
                    openRecordProblemPlay(
                      navigate,
                      {
                        gameId: game.id,
                        difficulty,
                        problemId: anyProblemId,
                      },
                      { fromGameHome: true },
                    ),
            openTargetsScreen: () =>
              openSettingsPanel(navigate, "random", game.id),
          });
        }
        return problemId;
      },
      onPlayProblem({ difficulty, problemId }) {
        openRecordProblemPlay(
          navigate,
          {
            gameId: game.id,
            difficulty,
            problemId,
          },
          { fromGameHome: true },
        );
      },
      describeProblem,
      featureAxes: game.problemFeatureFilter.axes,
      findProblemFeatureValues,
    },
  };
}
