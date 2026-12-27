import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { bridgesCatalogEntry } from "@/app/game-integration/bridges/bridges-catalog-entry";
import { fleetPuzzleCatalogEntry } from "@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry";
import { fukumenzanCatalogEntry } from "@/app/game-integration/fukumenzan/fukumenzan-catalog-entry";
import type {
  GameCatalogEntry,
  RecordProblemPlayDestination,
} from "@/app/game-integration/game-catalog-entry";
import { hakoiriMusumeCatalogEntry } from "@/app/game-integration/hakoiri-musume/hakoiri-musume-catalog-entry";
import { hitofudePuzzleCatalogEntry } from "@/app/game-integration/hitofude-puzzle/hitofude-puzzle-catalog-entry";
import { iceFloorMazeCatalogEntry } from "@/app/game-integration/ice-floor-maze/ice-floor-maze-catalog-entry";
import { kotobaAteCatalogEntry } from "@/app/game-integration/kotoba-ate/kotoba-ate-catalog-entry";
import { lightUpCatalogEntry } from "@/app/game-integration/light-up/light-up-catalog-entry";
import { lineConnectCatalogEntry } from "@/app/game-integration/line-connect/line-connect-catalog-entry";
import { loopPuzzleCatalogEntry } from "@/app/game-integration/loop-puzzle/loop-puzzle-catalog-entry";
import { magicSquareCatalogEntry } from "@/app/game-integration/magic-square/magic-square-catalog-entry";
import { make24CatalogEntry } from "@/app/game-integration/make-24/make-24-catalog-entry";
import { minesweeperCatalogEntry } from "@/app/game-integration/minesweeper/minesweeper-catalog-entry";
import { nanpureCatalogEntry } from "@/app/game-integration/nanpure/nanpure-catalog-entry";
import { numberSnakeCatalogEntry } from "@/app/game-integration/number-snake/number-snake-catalog-entry";
import { nurikabeCatalogEntry } from "@/app/game-integration/nurikabe/nurikabe-catalog-entry";
import { packingPuzzleCatalogEntry } from "@/app/game-integration/packing-puzzle/packing-puzzle-catalog-entry";
import { parkingJamCatalogEntry } from "@/app/game-integration/parking-jam/parking-jam-catalog-entry";
import { pearlLoopCatalogEntry } from "@/app/game-integration/pearl-loop/pearl-loop-catalog-entry";
import { reflectionCatalogEntry } from "@/app/game-integration/reflection/reflection-catalog-entry";
import { shikakuCatalogEntry } from "@/app/game-integration/shikaku/shikaku-catalog-entry";
import { shuttleParkingCatalogEntry } from "@/app/game-integration/shuttle-parking/shuttle-parking-catalog-entry";
import { skyscrapersCatalogEntry } from "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry";
import { slidePuzzleCatalogEntry } from "@/app/game-integration/slide-puzzle/slide-puzzle-catalog-entry";
import { solitaireCatalogEntry } from "@/app/game-integration/solitaire/solitaire-catalog-entry";
import { takuzuCatalogEntry } from "@/app/game-integration/takuzu/takuzu-catalog-entry";
import { tentsCatalogEntry } from "@/app/game-integration/tents/tents-catalog-entry";
import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { waterSortCatalogEntry } from "@/app/game-integration/water-sort/water-sort-catalog-entry";
import { isFeatureEnabled } from "@/lib/feature-flags";

const allGames: readonly GameCatalogEntry[] = [
  waterSortCatalogEntry,
  nanpureCatalogEntry,
  minesweeperCatalogEntry,
  parkingJamCatalogEntry,
  slidePuzzleCatalogEntry,
  takuzuCatalogEntry,
  reflectionCatalogEntry,
  hitofudePuzzleCatalogEntry,
  lineConnectCatalogEntry,
  iceFloorMazeCatalogEntry,
  tsumeShogiCatalogEntry,
  hakoiriMusumeCatalogEntry,
  bridgesCatalogEntry,
  solitaireCatalogEntry,
  fukumenzanCatalogEntry,
  lightUpCatalogEntry,
  magicSquareCatalogEntry,
  shuttleParkingCatalogEntry,
  nurikabeCatalogEntry,
  loopPuzzleCatalogEntry,
  shikakuCatalogEntry,
  packingPuzzleCatalogEntry,
  skyscrapersCatalogEntry,
  make24CatalogEntry,
  tentsCatalogEntry,
  numberSnakeCatalogEntry,
  pearlLoopCatalogEntry,
  kotobaAteCatalogEntry,
  fleetPuzzleCatalogEntry,
];

export const gameCatalog = allGames.filter(({ homePath }) =>
  isFeatureEnabled(homePath),
);

export function findGameCatalogEntry(
  gameId: string,
): GameCatalogEntry | undefined {
  return gameCatalog.find((game) => game.id === gameId);
}

export function findRecordProblemPlayDestination(
  record: PlayRecord,
): RecordProblemPlayDestination | null {
  const game = findGameCatalogEntry(record.gameId);
  const target = game?.recordProblemPlayTarget(record);
  return game && target ? { ...target, playPath: game.playPath } : null;
}

export function findAttemptProblemPlayDestination(
  attempt: PlayAttempt,
): RecordProblemPlayDestination | null {
  const game = findGameCatalogEntry(attempt.gameId);
  const target = game?.attemptProblemPlayTarget(attempt);
  return game && target ? { ...target, playPath: game.playPath } : null;
}
