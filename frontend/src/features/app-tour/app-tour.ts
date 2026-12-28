import {
  readPlayAttempts,
  readPlayRecords,
  subscribePlayAttempts,
} from "@/features/records/read-play-history";
import {
  isPlayHistoryIncomplete,
  subscribeRecordSyncStatus,
} from "@/features/records/read-record-sync-status";
import { getDefaultStorage } from "@/lib/browser-storage";

/** `how-to-play` は遊び方の場所を、`piece` は1問解いた後にピースの使い方を示す。 */
const stages = ["how-to-play", "piece", "closed"] as const;

export type AppTourStage = (typeof stages)[number];

const storageKey = "pa-zzle.app-tour.v1";
const listeners = new Set<() => void>();

let storedStage: AppTourStage | null | undefined;
let hasFoundPlayHistory = false;
let hasStarted = false;

function readStoredStage(): AppTourStage | null {
  try {
    const stored = getDefaultStorage()?.getItem(storageKey);
    return stages.find((stage) => stage === stored) ?? null;
  } catch {
    return null;
  }
}

function changeStage(stage: AppTourStage): void {
  storedStage = stage;
  try {
    getDefaultStorage()?.setItem(storageKey, stage);
  } catch {
    // 保存できない環境でも、アプリを開いている間の進みは保つ。
  }
  for (const listener of listeners) listener();
}

// 履歴が多い人の端末で読み直しを繰り返さないよう、見つけたことを覚えておく。
function hasPlayHistory(): boolean {
  hasFoundPlayHistory ||=
    readPlayAttempts().length > 0 || readPlayRecords().length > 0;
  return hasFoundPlayHistory;
}

function getStage(): AppTourStage {
  if (storedStage === undefined) storedStage = readStoredStage();
  if (storedStage !== null) return storedStage;
  if (hasPlayHistory()) return "closed";
  // 送受信を始めるたびに、履歴が揃っていない間が来る。始めた案内を、その間に消さない。
  hasStarted ||= !isPlayHistoryIncomplete();
  return hasStarted ? "how-to-play" : "closed";
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const unsubscribeAttempts = subscribePlayAttempts(listener);
  const unsubscribeSync = subscribeRecordSyncStatus(listener);
  return () => {
    listeners.delete(listener);
    unsubscribeAttempts();
    unsubscribeSync();
  };
}

function finishHowToPlay(): void {
  if (getStage() === "how-to-play") changeStage("piece");
}

export const appTour = {
  getStage,
  subscribe,
  finishHowToPlay,
  close: () => changeStage("closed"),
};

export const _private = {
  /** アプリを開き直したときと同じく、覚えていることを捨てる。 */
  reset() {
    storedStage = undefined;
    hasFoundPlayHistory = false;
    hasStarted = false;
  },
};
