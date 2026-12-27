import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type GameCatalogEntry,
  toZukanGameSource,
} from "@/app/game-integration/game-catalog-entry";
import { usePlayHistoryImport } from "@/features/records/hooks/use-play-history-import";
import { usePlayRecords } from "@/features/records/hooks/use-play-records";
import {
  readPlayAttemptsSnapshot,
  subscribePlayAttempts,
} from "@/features/records/read-play-history";
import type { ZukanContinuation } from "@/features/zukan/zukan-collection";
import {
  createZukanContinuations,
  type ZukanContinuations,
} from "@/features/zukan/zukan-continuation";
import { scheduleIdleTask } from "@/lib/idle-task";

export type AppHome = {
  selectedGameIndex: number;
  selectedGameContinuation: ZukanContinuation | null;
  selectGame: (index: number) => void;
  records: readonly PlayRecord[];
  attempts: readonly PlayAttempt[];
};

type AppHomeOptions = {
  opensCovered: boolean;
  originGameId?: string | null;
  fallbackGameId?: string;
};

/** 選んだときに待たせないよう、ゲームの続きを先に求めておく。 */
function prefetchContinuations(
  gameIds: readonly string[],
  continuations: ZukanContinuations,
): () => void {
  const pending = [...gameIds];
  let cancel = () => {};
  function findNext() {
    const gameId = pending.shift();
    if (gameId === undefined) {
      return;
    }
    continuations.find(gameId);
    cancel = scheduleIdleTask(findNext);
  }
  cancel = scheduleIdleTask(findNext);
  return () => cancel();
}

type GameSelectionCandidates = {
  chosenGameId: string | null;
  originGameId?: string | null;
  findLatestPlayedGameId: () => string | null;
  fallbackGameId?: string;
};

function findSelectedGameIndex(
  games: readonly Pick<GameCatalogEntry, "id">[],
  {
    chosenGameId,
    originGameId,
    findLatestPlayedGameId,
    fallbackGameId,
  }: GameSelectionCandidates,
): number {
  const chosenIndex = games.findIndex(({ id }) => id === chosenGameId);
  if (chosenIndex !== -1) return chosenIndex;
  const originGameIndex = games.findIndex(({ id }) => id === originGameId);
  if (originGameIndex !== -1) return originGameIndex;
  const latestPlayedGameId = findLatestPlayedGameId();
  const latestPlayedIndex = games.findIndex(
    ({ id }) => id === latestPlayedGameId,
  );
  if (latestPlayedIndex !== -1) return latestPlayedIndex;
  return Math.max(
    games.findIndex(({ id }) => id === fallbackGameId),
    0,
  );
}

export function useAppHome(
  games: readonly GameCatalogEntry[],
  { opensCovered, originGameId, fallbackGameId }: AppHomeOptions,
): AppHome {
  const { records } = usePlayRecords();
  const attempts = useSyncExternalStore(
    subscribePlayAttempts,
    readPlayAttemptsSnapshot,
  );
  const [chosenGameId, setChosenGameId] = useState<string | null>(null);
  // 続きを求めるには問題集の索引が要り、作るのが重い。タイトルで覆われている間は、タイトルを描いたあとに求める。
  const defersContinuations = useDeferredValue(false, opensCovered);
  const continuations = useMemo(
    () =>
      defersContinuations
        ? null
        : createZukanContinuations(
            games.map(toZukanGameSource),
            records,
            attempts,
          ),
    [defersContinuations, games, records, attempts],
  );

  useEffect(() => {
    if (continuations === null) {
      return;
    }
    return prefetchContinuations(
      games.map(({ id }) => id),
      continuations,
    );
  }, [games, continuations]);

  const selectedGameIndex = findSelectedGameIndex(games, {
    chosenGameId,
    originGameId,
    // 離脱はこの画面を描いたあとに保存されることがあるので、選ぶまでは求め直す。
    findLatestPlayedGameId() {
      return continuations?.findLatestPlayedGameId() ?? null;
    },
    fallbackGameId,
  });
  const selectedGame = games[selectedGameIndex];

  // 覆われている間に取り込まれた履歴が、覆いが外れた後に描かれることもある。
  const [wasImportedCovered, setWasImportedCovered] = useState(false);
  if (wasImportedCovered && !opensCovered && selectedGame && continuations) {
    setWasImportedCovered(false);
    setChosenGameId(selectedGame.id);
  }
  usePlayHistoryImport(() => {
    if (opensCovered) {
      setWasImportedCovered(true);
    } else if (selectedGame) {
      setChosenGameId(selectedGame.id);
    }
  });

  return {
    selectedGameIndex,
    selectedGameContinuation:
      selectedGame && continuations
        ? continuations.find(selectedGame.id)
        : null,
    selectGame(index) {
      const game = games[index];
      if (game) setChosenGameId(game.id);
    },
    records,
    attempts,
  };
}

export const _private = { findSelectedGameIndex };
