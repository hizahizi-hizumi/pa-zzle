import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedLineConnectResult } from "@/app/game-integration/line-connect/RecordedLineConnectResult";
import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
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
import { lineConnectPictogram } from "@/games/line-connect/ui/line-connect-pictogram";
import { lineConnectPlayRecordDisplay } from "@/games/line-connect/ui/play-record-display";
import {
  formatLineConnectProblemFeatures,
  lineConnectProblemFeatureAxisDisplays,
} from "@/games/line-connect/ui/problem-features";

export const lineConnectCatalogEntry = createGameCatalogEntry({
  name: LINE_CONNECT_DISPLAY_NAME,
  pictogram: lineConnectPictogram,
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
