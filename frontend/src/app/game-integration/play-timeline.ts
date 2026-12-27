import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  findGameCatalogEntry,
  gameCatalog,
} from "@/app/game-integration/game-catalog";
import type {
  GameCatalogEntry,
  RecordProblemPlayTarget,
} from "@/app/game-integration/game-catalog-entry";
import type { PlayTimelineEntryDescription } from "@/app/game-integration/play-timeline-entry-description";
import {
  getPlayRecordMetricValue,
  PLAY_SCORE_METRIC_ID,
} from "@/features/records/play-record-definition";
import {
  listPlayTimelineEntries,
  type PlayTimelineEntry,
} from "@/features/records/play-timeline";
import {
  createZukanNumberFinder,
  type FindZukanNumber,
} from "@/features/zukan/zukan-number";
import { parseDifficultyLevel } from "@/games/difficulty";

type PlayTimelineEntryDestination = {
  game: GameCatalogEntry;
  problemId: ProblemId | undefined;
};

export function listCatalogPlayTimelineEntries(
  records: readonly PlayRecord[],
  attempts: readonly PlayAttempt[],
): PlayTimelineEntry[] {
  const gameIds = new Set<string>(gameCatalog.map(({ id }) => id));
  return listPlayTimelineEntries(
    records.filter(({ gameId }) => gameIds.has(gameId)),
    attempts.filter(({ gameId }) => gameIds.has(gameId)),
  );
}

function getEntryGameId(entry: PlayTimelineEntry): string {
  return entry.kind === "cleared" ? entry.record.gameId : entry.attempt.gameId;
}

function findEntryProblemTarget(
  game: GameCatalogEntry,
  entry: PlayTimelineEntry,
): RecordProblemPlayTarget | null {
  return entry.kind === "cleared"
    ? game.recordProblemPlayTarget(entry.record)
    : game.attemptProblemPlayTarget(entry.attempt);
}

const zukanNumberFinders = new Map<string, FindZukanNumber>();

function getZukanNumberFinder(game: GameCatalogEntry): FindZukanNumber {
  const existing = zukanNumberFinders.get(game.id);
  if (existing) {
    return existing;
  }
  const finder = createZukanNumberFinder(game.listPoolProblemIds);
  zukanNumberFinders.set(game.id, finder);
  return finder;
}

function requireEntryGame(entry: PlayTimelineEntry): GameCatalogEntry {
  const game = findGameCatalogEntry(getEntryGameId(entry));
  if (game === undefined) {
    throw new Error(
      "時間の流れには、今のアプリにあるゲームのプレイだけを並べる",
    );
  }
  return game;
}

export function describePlayTimelineEntry(
  entry: PlayTimelineEntry,
): PlayTimelineEntryDescription {
  const game = requireEntryGame(entry);
  const display = game.playRecordDisplay;
  const comparisonKey =
    entry.kind === "cleared"
      ? display.definition.getComparisonKey(entry.record)
      : entry.attempt.start.difficulty;
  const target = findEntryProblemTarget(game, entry);
  const targetDifficulty = parseDifficultyLevel(target?.difficulty);

  return {
    gameName: game.name,
    pictogram: game.pictogram,
    levelLabel:
      comparisonKey === null ? null : display.getComparisonLabel(comparisonKey),
    zukanNumber:
      target === null || targetDifficulty === undefined
        ? null
        : getZukanNumberFinder(game)(targetDifficulty, target.problemId),
    score:
      entry.kind === "cleared"
        ? getPlayRecordMetricValue(
            entry.record,
            display.definition,
            PLAY_SCORE_METRIC_ID,
          )
        : null,
  };
}

export function findPlayTimelineEntryDestination(
  entry: PlayTimelineEntry,
): PlayTimelineEntryDestination {
  const game = requireEntryGame(entry);
  return {
    game,
    problemId: findEntryProblemTarget(game, entry)?.problemId,
  };
}
