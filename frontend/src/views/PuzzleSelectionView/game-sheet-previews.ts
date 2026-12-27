import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  type GameCatalogEntry,
  toZukanGameSource,
} from "@/app/game-integration/game-catalog-entry";
import { subscribeZukanPieceFramed } from "@/app/shell/zukan-piece-transit";
import {
  getZukanSheetPreview,
  type ZukanSheetPreview,
} from "@/features/zukan/ui/zukan-sheet-preview";
import { deriveGameZukan } from "@/features/zukan/zukan-collection";
import {
  findZukanOpenSheet,
  hasZukanProblemChanged,
  markZukanProblemViewed,
  type ZukanOpenSheet,
} from "@/features/zukan/zukan-open-sheet";
import {
  readZukanLastViewed,
  writeZukanLastViewed,
} from "@/features/zukan/zukan-viewed-history";
import type { DifficultyLevel } from "@/games/difficulty";
import { scheduleIdleTask } from "@/lib/idle-task";
import { afterScreenTransition } from "@/lib/screen-transition";
import { orderFromSelected } from "@/views/PuzzleSelectionView/carousel-order";

type Plays = {
  records: readonly PlayRecord[];
  attempts: readonly PlayAttempt[];
};

// ホームへ戻るたびに求め直さないよう、同じ記録と試行から求めた台紙はアプリが開いている間持っておく。
let sheetsPlays: Plays | null = null;
const sheets = new Map<string, ZukanOpenSheet | null>();

function forgetSheetsOfOtherPlays(plays: Plays): void {
  if (
    sheetsPlays?.records !== plays.records ||
    sheetsPlays.attempts !== plays.attempts
  ) {
    sheetsPlays = plays;
    sheets.clear();
  }
}

function findOpenSheet(
  game: GameCatalogEntry,
  plays: Plays,
): ZukanOpenSheet | null {
  forgetSheetsOfOtherPlays(plays);
  const cached = sheets.get(game.id);
  if (cached !== undefined) {
    return cached;
  }
  const source = toZukanGameSource(game);
  const sheet = findZukanOpenSheet(
    source,
    deriveGameZukan(source, plays.records, plays.attempts),
    plays.records,
    readZukanLastViewed(game.id),
  );
  sheets.set(game.id, sheet);
  return sheet;
}

function toProblemFraming(
  game: GameCatalogEntry,
  plays: Plays,
  difficulty: string,
  index: number,
): { showsChange: boolean; markViewed: () => void } {
  const source = toZukanGameSource(game);
  const zukan = deriveGameZukan(source, plays.records, plays.attempts);
  const lastViewed = readZukanLastViewed(game.id);
  return {
    showsChange: hasZukanProblemChanged(zukan, lastViewed, difficulty, index),
    markViewed() {
      const viewed = markZukanProblemViewed(
        zukan,
        lastViewed,
        difficulty,
        index,
      );
      if (viewed === null) {
        return;
      }
      writeZukanLastViewed(game.id, viewed);
      sheets.delete(game.id);
    },
  };
}

function hasSheet(game: GameCatalogEntry, plays: Plays): boolean {
  forgetSheetsOfOtherPlays(plays);
  return sheets.has(game.id);
}

/** 問題集の全問から台紙を導く処理で描画を塞がないよう、空いている時間に分ける。送ったときに先に通る額を優先する。 */
function findOpenSheetsWhenIdle(
  games: readonly GameCatalogEntry[],
  selectedGameId: string,
  plays: Plays,
  onFound: () => void,
): () => void {
  // `games` はカルーセルに並べる順に渡す。
  const pending = orderFromSelected(
    games,
    games.findIndex(({ id }) => id === selectedGameId),
  ).filter((game) => !hasSheet(game, plays));
  if (pending.length === 0) {
    return function cancelNothing() {};
  }
  let cancelIdle = function cancelNothing() {};
  function findNext() {
    const game = pending.shift();
    if (game === undefined) {
      return;
    }
    findOpenSheet(game, plays);
    onFound();
    cancelIdle = scheduleIdleTask(findNext);
  }
  // 1つ導くだけでも数コマ分かかることがあるので、画面の行き来の動きが終わってから始める。
  const cancelWaiting = afterScreenTransition(() => {
    cancelIdle = scheduleIdleTask(findNext);
  });
  return () => {
    cancelWaiting();
    cancelIdle();
  };
}

function subscribeViewportSize(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

function getViewportSize(): string {
  return `${window.innerWidth}x${window.innerHeight}`;
}

export type GameSheetPreview = ZukanSheetPreview & {
  gameId: string;
  difficulty: DifficultyLevel;
  problemCount: number;
};

// 額は同じ元のあいだ絵を描き直さないので、元が同じなら同じものを返す。
const gamePreviews = new Map<string, GameSheetPreview>();

function toGameSheetPreview(
  gameId: string,
  difficulty: DifficultyLevel,
  preview: ZukanSheetPreview,
): GameSheetPreview {
  const cached = gamePreviews.get(gameId);
  if (
    cached !== undefined &&
    cached.difficulty === difficulty &&
    cached.appearanceKey === preview.appearanceKey
  ) {
    return cached;
  }
  const gamePreview = {
    ...preview,
    gameId,
    difficulty,
    problemCount: preview.statuses.length,
  };
  gamePreviews.set(gameId, gamePreview);
  return gamePreview;
}

export function useGameSheetPreviews(
  games: readonly GameCatalogEntry[],
  selectedGameId: string | undefined,
  records: readonly PlayRecord[],
  attempts: readonly PlayAttempt[],
): ReadonlyMap<string, GameSheetPreview> {
  const viewportSize = useSyncExternalStore(
    subscribeViewportSize,
    getViewportSize,
  );
  const plays = useMemo(() => ({ records, attempts }), [records, attempts]);
  const [foundCount, setFoundCount] = useState(0);
  const [framedCount, setFramedCount] = useState(0);
  const selectedGame = games.find(({ id }) => id === selectedGameId);

  useEffect(() => {
    if (selectedGame === undefined) {
      return;
    }
    return subscribeZukanPieceFramed(({ gameId, difficulty, index }) => {
      if (gameId !== selectedGame.id) {
        return null;
      }
      const { showsChange, markViewed } = toProblemFraming(
        selectedGame,
        plays,
        difficulty,
        index,
      );
      return {
        showsChange,
        markFramed() {
          markViewed();
          setFramedCount((count) => count + 1);
        },
      };
    });
  }, [selectedGame, plays]);
  useEffect(() => {
    if (selectedGameId === undefined) {
      return;
    }
    return findOpenSheetsWhenIdle(games, selectedGameId, plays, () =>
      setFoundCount((count) => count + 1),
    );
  }, [games, plays, selectedGameId]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: ほかのゲームの台紙を1つ求め終えるたびと、ピースが額の台紙にはまるたびに、見せるものを求め直す。
  return useMemo(() => {
    const [viewportWidthPx = 0, viewportHeightPx = 0] = viewportSize
      .split("x")
      .map(Number);
    const previews = new Map<string, GameSheetPreview>();
    for (const game of games) {
      if (game.id !== selectedGameId && !hasSheet(game, plays)) {
        continue;
      }
      const sheet = findOpenSheet(game, plays);
      if (sheet !== null) {
        previews.set(
          game.id,
          toGameSheetPreview(
            game.id,
            sheet.difficulty,
            getZukanSheetPreview(
              sheet.statuses,
              sheet.latestSolvedIndex,
              viewportWidthPx,
              viewportHeightPx,
            ),
          ),
        );
      }
    }
    return previews;
  }, [games, selectedGameId, plays, foundCount, viewportSize, framedCount]);
}
