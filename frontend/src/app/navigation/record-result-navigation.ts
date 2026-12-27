import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { useEffect } from "react";
import { createRecordResultLocationState } from "@/app/navigation/record-result-location-state";
import type { PlayRecordSaveOutcome } from "@/features/records/save-play-record";
import { afterScreenTransition } from "@/lib/screen-transition";
import { useNavigate } from "@/router";

export function useRecordResultNavigation(
  resultReached: boolean,
  record: PlayRecord | null,
  recordOutcome: PlayRecordSaveOutcome | null,
): boolean {
  const navigate = useNavigate();
  const navigatesToRecordResult = resultReached && record !== null;

  // 保存結果は記録を保存する effect の後のレンダーで決まるので、遷移も effect で待つ。
  useEffect(() => {
    if (!resultReached || !record || !recordOutcome) {
      return;
    }
    // クリア済みのプレイを開き直すと、プレイ画面へ入る動きの途中で結果が決まる。動きの途中の行き来は捨てられるので、終わるまで待つ。
    return afterScreenTransition(() => {
      navigate("/puzzles/:game/result/:recordId", {
        params: { game: record.gameId, recordId: record.id },
        replace: true,
        state: createRecordResultLocationState(recordOutcome, record),
      });
    });
  }, [navigate, record, recordOutcome, resultReached]);

  return navigatesToRecordResult;
}
