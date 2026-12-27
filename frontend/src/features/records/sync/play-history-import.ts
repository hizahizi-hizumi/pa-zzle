import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import type { SyncResponse } from "@pa-zzle/shared/records/sync-contract";
import {
  importPlayAttempt,
  notifyPlayAttemptsChanged,
  removeClearedPlayAttempts,
  selectNewerPlayAttempts,
} from "@/features/records/play-attempt-storage";
import {
  importPlayRecord,
  readPlayRecords,
  selectMissingPlayRecords,
} from "@/features/records/storage";
import type { BrowserStorage } from "@/lib/browser-storage";
import { yieldToBrowser } from "@/lib/yield-task";

const RESERVED_SPACE_KEY = "pa-zzle.record-sync.reserved-space";
const RESERVED_SPACE_LENGTH = 256 * 1024;

/** `importCount` は、読んだときまでに取り込みを知らせた回数。 */
export type PublishedPlayHistory = {
  importCount: number;
  records: readonly PlayRecord[];
};

const importListeners = new Set<() => void>();
const publishListeners = new Set<(history: PublishedPlayHistory) => void>();
let importCount = 0;

/** 空きの量は調べられないので、残したい分を仮に書けたときだけ `write` を呼ぶ。 */
function writeWithSpaceLeft(storage: BrowserStorage, write: () => void): void {
  try {
    storage.setItem(RESERVED_SPACE_KEY, " ".repeat(RESERVED_SPACE_LENGTH));
    write();
  } finally {
    releaseReservedSpace(storage);
  }
}

/** 書いている途中でアプリが落ちると残るので、起動したときにも呼ぶ。 */
export function releaseReservedSpace(storage: BrowserStorage): void {
  storage.removeItem(RESERVED_SPACE_KEY);
}

type PlayHistoryImport = {
  /** 足りずに保存できなかった分があれば偽。保存できた分は残る。 */
  isComplete: boolean;
  hasChanged: boolean;
};

export function importPlayHistory(
  { records, attempts }: Pick<SyncResponse["changes"], "records" | "attempts">,
  storage: BrowserStorage,
): PlayHistoryImport {
  let hasChanged = false;
  try {
    const missingRecords = selectMissingPlayRecords(records, storage);
    if (missingRecords.length > 0) {
      writeWithSpaceLeft(storage, () => {
        for (const record of missingRecords) {
          importPlayRecord(record, storage);
          hasChanged = true;
        }
      });
    }
    const newerAttempts = selectNewerPlayAttempts(attempts, storage);
    if (newerAttempts.length > 0) {
      writeWithSpaceLeft(storage, () => {
        for (const attempt of newerAttempts) {
          importPlayAttempt(attempt, storage);
          hasChanged = true;
        }
      });
    }
    return { isComplete: true, hasChanged };
  } catch {
    return { isComplete: false, hasChanged };
  }
}

/** 取り込んだ分を画面が読み直す前に、保存と同じ処理の中で呼ぶ。待ちを挟むと、その間に描き直した画面に試行だけが先に見える。 */
export function announcePlayHistoryImport(): void {
  importCount += 1;
  for (const listener of importListeners) {
    listener();
  }
}

export function subscribePlayHistoryImport(listener: () => void): () => void {
  importListeners.add(listener);
  return () => {
    importListeners.delete(listener);
  };
}

/** 取り込んだ分を画面に読み直させる。図鑑などを求め直すのが重いので、ページごとには呼ばない。 */
export async function publishImportedPlayHistory(
  storage: BrowserStorage,
): Promise<void> {
  await yieldToBrowser();
  // 試行は、その完了記録より先に届くことがある。
  removeClearedPlayAttempts(storage);
  await yieldToBrowser();
  const records = readPlayRecords(storage);
  const readImportCount = importCount;
  await yieldToBrowser();
  for (const listener of publishListeners) {
    listener({ importCount: readImportCount, records });
  }
  notifyPlayAttemptsChanged();
}

export function subscribePublishedPlayHistory(
  listener: (history: PublishedPlayHistory) => void,
): () => void {
  publishListeners.add(listener);
  return () => {
    publishListeners.delete(listener);
  };
}

export function getPlayHistoryImportCount(): number {
  return importCount;
}
