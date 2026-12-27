import {
  getAbandonedPlayAttempts,
  type PlayAttempt,
} from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  findLatestPlayedAt,
  type ZukanPlaySource,
} from "@/features/zukan/zukan-collection";

function findNewestPlayTimes(
  records: readonly PlayRecord[],
  attempts: readonly PlayAttempt[],
): ReadonlyMap<string, number> {
  const newestTimes = new Map<string, number>();
  function notePlay(gameId: string, playedAt: number) {
    newestTimes.set(gameId, Math.max(newestTimes.get(gameId) ?? 0, playedAt));
  }
  for (const record of records) {
    notePlay(record.gameId, record.completedAt);
  }
  for (const attempt of getAbandonedPlayAttempts(attempts, records)) {
    notePlay(attempt.gameId, attempt.abandonment.abandonedAt);
  }
  return newestTimes;
}

// 履歴を図鑑に使えるかは問題集の索引で確かめ、索引を作るのは重いので、
// 記録と試行の最も新しい時刻が新しいゲームから順に、それより新しいプレイが見つかったところまでだけ求める。
function findLatestPlayedGame(
  games: readonly ZukanPlaySource[],
  records: readonly PlayRecord[],
  attempts: readonly PlayAttempt[],
): string | null {
  const newestTimes = findNewestPlayTimes(records, attempts);
  const candidates = games
    .flatMap((game) => {
      const newestTime = newestTimes.get(game.id);
      return newestTime === undefined ? [] : [{ game, newestTime }];
    })
    .sort((left, right) => right.newestTime - left.newestTime);
  let latest: { gameId: string; playedAt: number } | null = null;
  for (const { game, newestTime } of candidates) {
    if (latest !== null && newestTime <= latest.playedAt) break;
    const playedAt = findLatestPlayedAt(game, records, attempts);
    if (playedAt !== null && (latest === null || playedAt > latest.playedAt)) {
      latest = { gameId: game.id, playedAt };
    }
  }
  return latest?.gameId ?? null;
}

export function createLatestPlayedGameFinder(
  games: readonly ZukanPlaySource[],
  records: readonly PlayRecord[],
  attempts: readonly PlayAttempt[],
): () => string | null {
  let latestPlayedGameId: string | null | undefined;
  return function findLatestPlayedGameId() {
    if (latestPlayedGameId === undefined) {
      latestPlayedGameId = findLatestPlayedGame(games, records, attempts);
    }
    return latestPlayedGameId;
  };
}
