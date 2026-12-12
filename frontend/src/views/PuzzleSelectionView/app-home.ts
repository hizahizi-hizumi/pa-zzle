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
import type { PlayAttempt } from "@/features/records/play-attempt";
import type { PlayRecord } from "@/features/records/play-record";
import {
  readPlayAttemptsSnapshot,
  readPlayRecords,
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
  /** ホームを開いたときの完了記録と、離脱したプレイ。 */
  records: readonly PlayRecord[];
  attempts: readonly PlayAttempt[];
};

type AppHomeOptions = {
  opensCovered: boolean;
  /** ゲームの画面からホームへ来たときの、そのゲーム。 */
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
  /** 選んだゲームも戻る前にいたゲームも並びに無いときだけ求める。 */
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
  const [records] = useState(() => readPlayRecords());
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
