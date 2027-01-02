import { createGameCatalogEntry } from "@/app/game-integration/create-game-catalog-entry";
import { RecordedWadoKaichinResult } from "@/app/game-integration/wado-kaichin/RecordedWadoKaichinResult";
import silhouette from "@/games/wado-kaichin/assets/silhouette.svg?raw";
import {
  isWadoKaichinPlayRecord,
  restoreWadoKaichinRecordedResult,
} from "@/games/wado-kaichin/play-record";
import { wadoKaichinDictionaryFile } from "@/games/wado-kaichin/problem/dictionary-file";
import {
  findWadoKaichinPoolProblemFeatures,
  listWadoKaichinPoolProblemIds,
  wadoKaichinProblemFeatureAxes,
} from "@/games/wado-kaichin/problem/problem-pool";
import { canSelectWadoKaichinProblemById } from "@/games/wado-kaichin/problem-selection";
import { wadoKaichinPlayRecordDisplay } from "@/games/wado-kaichin/ui/play-record-display";
import {
  formatWadoKaichinProblemFeatures,
  wadoKaichinProblemFeatureAxisDisplays,
} from "@/games/wado-kaichin/ui/problem-features";
import { wadoKaichinGameIdentity } from "@/games/wado-kaichin/ui/wado-kaichin-game-identity";

export const wadoKaichinCatalogEntry = createGameCatalogEntry({
  identity: wadoKaichinGameIdentity,
  silhouette,
  searchWords: [
    "わどうかいちん",
    "わどうかいほう",
    "漢字",
    "かんじ",
    "熟語",
    "じゅくご",
  ],
  homePath: "/puzzles/wado-kaichin",
  preloadPlayData() {
    // 読み込めなくても知らせず、プレイ画面を開いたときに読み込み直す。
    wadoKaichinDictionaryFile.load().catch(() => {});
  },
  playRecordDisplay: wadoKaichinPlayRecordDisplay,
  isPlayRecord: isWadoKaichinPlayRecord,
  canSelectProblemById: canSelectWadoKaichinProblemById,
  restoreRecordedResult: restoreWadoKaichinRecordedResult,
  RecordedResult: RecordedWadoKaichinResult,
  listPoolProblemIds: listWadoKaichinPoolProblemIds,
  findPoolProblemFeatures: findWadoKaichinPoolProblemFeatures,
  formatProblemFeatures: formatWadoKaichinProblemFeatures,
  problemFeatureAxes: wadoKaichinProblemFeatureAxes,
  problemFeatureAxisDisplays: wadoKaichinProblemFeatureAxisDisplays,
});
