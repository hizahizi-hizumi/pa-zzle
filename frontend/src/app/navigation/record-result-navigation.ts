import { useEffect } from "react";
import { createRecordResultLocationState } from "@/app/navigation/record-result-location-state";
import type { PlayRecord } from "@/features/records/play-record";
import type { PlayRecordSaveOutcome } from "@/features/records/save-play-record";
import { useNavigate } from "@/router";

export function useRecordResultNavigation(
  resultReached: boolean,
  record: PlayRecord | null,
  recordOutcome: PlayRecordSaveOutcome | null,
): boolean {
  const navigate = useNavigate();
  const navigatesToRecordResult = resultReached && record !== null;

  useEffect(() => {
    if (!resultReached || !record || !recordOutcome) {
      return;
    }
    navigate("/puzzles/:game/result/:recordId", {
      params: { game: record.gameId, recordId: record.id },
      replace: true,
      state: createRecordResultLocationState(recordOutcome, record),
    });
  }, [navigate, record, recordOutcome, resultReached]);

  return navigatesToRecordResult;
}
