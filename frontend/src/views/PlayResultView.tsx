import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { useMemo, useState } from "react";
import { useLocation, useNavigationType } from "react-router";
import {
  findGameCatalogEntry,
  findRecordProblemPlayDestination,
} from "@/app/game-integration/game-catalog";
import { toZukanGameSource } from "@/app/game-integration/game-catalog-entry";
import {
  createGameNavigation,
  openRecordProblemPlay,
} from "@/app/game-integration/game-navigation";
import {
  readRecordSaveOutcome,
  readUnsavedRecord,
} from "@/app/navigation/record-result-location-state";
import { openSettingsPanel } from "@/app/navigation/settings-navigation";
import { ResultEmblemContext } from "@/components/GameResultScreen/result-emblem";
import { useArrivingPlayRecords } from "@/features/records/hooks/use-arriving-play-records";
import { useSavePlayRecord } from "@/features/records/hooks/use-save-play-record";
import { readPlayRecords } from "@/features/records/read-play-history";
import { ArrivingRecordsNotice } from "@/features/records/ui/ArrivingRecordsNotice";
import { createResultRecordFeedback } from "@/features/records/ui/result-record-feedback";
import { ZukanResultPiece } from "@/features/zukan/ui/ZukanResultPiece";
import { findZukanSheetPlace } from "@/features/zukan/zukan-collection";
import { Link, useNavigate, useParams } from "@/router";

type StoredResult = {
  record: PlayRecord;
  previousRecords: readonly PlayRecord[];
};

function findStoredResult(
  records: readonly PlayRecord[],
  recordId: string,
): StoredResult | null {
  const index = records.findIndex(({ id }) => id === recordId);
  const record = records[index];
  return record ? { record, previousRecords: records.slice(0, index) } : null;
}

export function PlayResultView() {
  const { game: gameId, recordId } = useParams(
    "/puzzles/:game/result/:recordId",
  );
  const locationState = useLocation().state;
  const recordSaveOutcome = readRecordSaveOutcome(locationState);
  const hasJustCleared = useNavigationType() !== "POP";
  const navigate = useNavigate();
  const { records, isArriving } = useArrivingPlayRecords();
  // 見ている間にほかの端末の履歴が届いても、過去の成績との比べ方を変えない。
  const [shownResult, setShownResult] = useState(() =>
    findStoredResult(records, recordId),
  );
  let storedResult = shownResult;
  if (storedResult?.record.id !== recordId) {
    storedResult = findStoredResult(records, recordId);
    if (storedResult) setShownResult(storedResult);
  }
  const game = findGameCatalogEntry(gameId);
  const unsavedRecord = storedResult
    ? null
    : readUnsavedRecord(locationState, gameId, recordId);
  const retriedOutcome = useSavePlayRecord(
    hasJustCleared ? null : unsavedRecord,
    game?.playRecordDisplay.definition,
  );
  if (retriedOutcome && retriedOutcome.status !== "failed") {
    storedResult = findStoredResult(readPlayRecords(), recordId);
    if (storedResult) setShownResult(storedResult);
  }
  const record = storedResult?.record ?? unsavedRecord;
  const replayDestination = record && findRecordProblemPlayDestination(record);
  const failedRetry =
    retriedOutcome?.status === "failed" ? retriedOutcome : null;
  const noticeOutcome = hasJustCleared ? recordSaveOutcome : failedRetry;
  const sheetPlace = useMemo(
    () =>
      game && record
        ? findZukanSheetPlace(toZukanGameSource(game), record)
        : null,
    [game, record],
  );

  const resultScreen =
    game && record?.gameId === game.id
      ? game.renderRecordResult(record, {
          recordFeedback: createResultRecordFeedback(
            noticeOutcome,
            game.playRecordDisplay,
            storedResult
              ? {
                  currentRecord: storedResult.record,
                  previousRecords: storedResult.previousRecords,
                }
              : undefined,
          ),
          onReplay: replayDestination
            ? () => openRecordProblemPlay(navigate, replayDestination)
            : undefined,
          navigation: createGameNavigation(navigate, game, {
            openRandomTargetsScreen: () =>
              openSettingsPanel(navigate, "random", game.id),
          }),
        })
      : null;

  if (!record && isArriving) {
    return <ArrivingRecordsNotice />;
  }
  if (!resultScreen) {
    return (
      <section className="mx-auto w-full max-w-3xl py-8 text-center">
        <h1 className="text-heading">記録が見つかりません</h1>
        <Link
          to="/records"
          className="relative touch-target mt-6 inline-block text-supporting font-medium underline underline-offset-4"
        >
          記録へ戻る
        </Link>
      </section>
    );
  }

  return (
    <ResultEmblemContext
      // ピースは作ったときの評価の色で描き続けるので、結果から別の結果へ戻ったときに作り直す。
      value={
        game && <ZukanResultPiece key={recordId} sheetPlace={sheetPlace} />
      }
    >
      {resultScreen}
    </ResultEmblemContext>
  );
}
