import {
  useDeferredValue,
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
import { createLatestPlayedGameFinder } from "@/features/zukan/latest-played-game";

export type AppHome = {
  selectedGameIndex: number;
  selectGame: (index: number) => void;
};

type AppHomeOptions = {
  opensCovered: boolean;
  originGameId?: string | null;
  fallbackGameId?: string;
};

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
  // 最後に遊んだゲームを求めるには問題集の索引が要り、作るのが重い。タイトルで覆われている間は、タイトルを描いたあとに求める。
  const defersLatestPlayed = useDeferredValue(false, opensCovered);
  const findLatestPlayedGameId = useMemo(
    () =>
      defersLatestPlayed
        ? null
        : createLatestPlayedGameFinder(
            games.map(toZukanGameSource),
            records,
            attempts,
          ),
    [defersLatestPlayed, games, records, attempts],
  );

  const selectedGameIndex = findSelectedGameIndex(games, {
    chosenGameId,
    originGameId,
    // 離脱はこの画面を描いたあとに保存されることがあるので、選ぶまでは求め直す。
    findLatestPlayedGameId() {
      return findLatestPlayedGameId?.() ?? null;
    },
    fallbackGameId,
  });
  const selectedGame = games[selectedGameIndex];

  // 覆われている間に取り込まれた履歴が、覆いが外れた後に描かれることもある。
  const [wasImportedCovered, setWasImportedCovered] = useState(false);
  if (
    wasImportedCovered &&
    !opensCovered &&
    selectedGame &&
    findLatestPlayedGameId
  ) {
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
    selectGame(index) {
      const game = games[index];
      if (game) setChosenGameId(game.id);
    },
  };
}

export const _private = { findSelectedGameIndex };
