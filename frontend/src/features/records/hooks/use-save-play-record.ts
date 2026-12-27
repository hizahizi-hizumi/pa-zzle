import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { useEffect, useRef, useState } from "react";
import { capturePlayContext } from "@/features/records/play-context";
import type { PlayRecordDefinition } from "@/features/records/play-record-definition";
import type { PlayRecordSaveOutcome } from "@/features/records/save-play-record";
import { savePlayRecord } from "@/features/records/save-play-record";

type SavedRecordOutcome = {
  recordId: string;
  outcome: PlayRecordSaveOutcome;
};

export function useSavePlayRecord(
  record: PlayRecord | null,
  definition: PlayRecordDefinition | undefined,
): PlayRecordSaveOutcome | null {
  const savedRecordId = useRef<string | null>(null);
  const [saved, setSaved] = useState<SavedRecordOutcome | null>(null);

  useEffect(() => {
    if (!record || !definition || savedRecordId.current === record.id) {
      return;
    }

    savedRecordId.current = record.id;
    setSaved({
      recordId: record.id,
      outcome: savePlayRecord(
        { ...record, context: capturePlayContext(record, record.completedAt) },
        definition,
      ),
    });
  }, [definition, record]);

  return record && saved?.recordId === record.id ? saved.outcome : null;
}
