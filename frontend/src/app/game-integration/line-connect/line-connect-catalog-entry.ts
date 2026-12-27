import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedLineConnectResult } from "@/app/game-integration/line-connect/RecordedLineConnectResult";
import {
  isLineConnectPlayRecord,
  restoreLineConnectRecordedResult,
} from "@/games/line-connect/play-record";
import {
  findLineConnectPoolProblemFeatures,
  lineConnectProblemFeatureAxes,
  listLineConnectPoolProblemIds,
} from "@/games/line-connect/problem/problem-pool";
import { canSelectLineConnectProblemById } from "@/games/line-connect/problem-selection";
import { lineConnectGameIdentity } from "@/games/line-connect/ui/line-connect-game-identity";
import { lineConnectPlayRecordDisplay } from "@/games/line-connect/ui/play-record-display";
import {
  formatLineConnectProblemFeatures,
  lineConnectProblemFeatureAxisDisplays,
} from "@/games/line-connect/ui/problem-features";

export const lineConnectCatalogEntry = createGameCatalogEntry({
  identity: lineConnectGameIdentity,
  homePath: "/puzzles/line-connect",
  playRecordDisplay: lineConnectPlayRecordDisplay,
  isPlayRecord: isLineConnectPlayRecord,
  canSelectProblemById: canSelectLineConnectProblemById,
  restoreRecordedResult: restoreLineConnectRecordedResult,
  RecordedResult: RecordedLineConnectResult,
  listPoolProblemIds: listLineConnectPoolProblemIds,
  findPoolProblemFeatures: findLineConnectPoolProblemFeatures,
  formatProblemFeatures: formatLineConnectProblemFeatures,
  problemFeatureAxes: lineConnectProblemFeatureAxes,
  problemFeatureAxisDisplays: lineConnectProblemFeatureAxisDisplays,
});
