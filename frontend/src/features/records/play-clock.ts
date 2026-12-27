import type { PlayStartKey } from "@pa-zzle/shared/records/play-attempt";
import {
  isFiniteNumber,
  isNonNegativeFiniteNumber,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import { parseStoredJson } from "@/lib/browser-storage";
import { subscribeDocumentVisibility } from "@/lib/document-visibility";

/** `pausedMs` は、経過時間に数えない時間の合計。 */
export type TimedPlay = PlayStartKey & { pausedMs: number };

type PlayedTime = {
  startedAt: number;
  pausedMs: number;
  playedMs: number;
  ending?: { deviceTime: number; endedAt: number };
};

type RunningClock = { play: TimedPlay; playedMs: number; since: number };

// 途中の盤面と同じく、タブごとに、ゲームごとの最後のプレイだけを持つ。
const PLAY_CLOCK_KEY_PREFIX = "pa-zzle.play-clock.v1.";
// 2つの時計は、端末の時計が戻らなくてもわずかにずれる。
const CLOCK_DIFFERENCE_ALLOWANCE_MS = 1_000;

let running: RunningClock | null = null;

function isPlayedTime(value: unknown): value is PlayedTime {
  return (
    isRecordObject(value) &&
    isFiniteNumber(value.startedAt) &&
    isNonNegativeFiniteNumber(value.pausedMs) &&
    isNonNegativeFiniteNumber(value.playedMs) &&
    (value.ending === undefined ||
      (isRecordObject(value.ending) &&
        isFiniteNumber(value.ending.deviceTime) &&
        isFiniteNumber(value.ending.endedAt)))
  );
}

function readSavedTime(play: PlayStartKey): PlayedTime | null {
  try {
    const stored = window.sessionStorage.getItem(
      `${PLAY_CLOCK_KEY_PREFIX}${play.gameId}`,
    );
    const saved = stored === null ? null : parseStoredJson(stored);
    return isPlayedTime(saved) && saved.startedAt === play.startedAt
      ? saved
      : null;
  } catch {
    return null;
  }
}

function saveTime(gameId: string, time: PlayedTime): void {
  try {
    window.sessionStorage.setItem(
      `${PLAY_CLOCK_KEY_PREFIX}${gameId}`,
      JSON.stringify(time),
    );
  } catch {}
}

function measurePlayedTime(play: PlayStartKey): PlayedTime | null {
  if (
    running?.play.gameId !== play.gameId ||
    running.play.startedAt !== play.startedAt
  ) {
    return readSavedTime(play);
  }
  return {
    startedAt: play.startedAt,
    pausedMs: running.play.pausedMs,
    playedMs: running.playedMs + performance.now() - running.since,
  };
}

/**
 * 端末の時計が、プレイの間に戻らなければ `deviceTime` をそのまま返す。
 * 戻っていれば、戻らない時計で測った、遊んでいた時間の分だけ進んだ時刻を返す。
 */
export function correctPlayTime(
  play: PlayStartKey,
  deviceTime: number,
): number {
  const time = measurePlayedTime(play);
  const playedUntil = Math.round(
    play.startedAt + (time ? time.pausedMs + time.playedMs : 0),
  );
  return deviceTime < play.startedAt ||
    playedUntil - deviceTime > CLOCK_DIFFERENCE_ALLOWANCE_MS
    ? playedUntil
    : deviceTime;
}

/** 再読み込みの後に同じプレイの記録を作り直しても同じ記録になるよう、一度決めた時刻を返し続ける。 */
export function settlePlayEnd(play: PlayStartKey, deviceTime: number): number {
  const { ending } = readSavedTime(play) ?? {};
  if (ending?.deviceTime === deviceTime) {
    return ending.endedAt;
  }
  const endedAt = correctPlayTime(play, deviceTime);
  const time = measurePlayedTime(play);
  if (time) {
    saveTime(play.gameId, { ...time, ending: { deviceTime, endedAt } });
  }
  return endedAt;
}

/** 戻り値を呼ぶまで、遊んでいる時間を戻らない時計で測る。 */
export function runPlayClock(play: TimedPlay): () => void {
  const clock: RunningClock = {
    play,
    // ページが無かった間は戻らない時計で測れないので、端末の時計が戻っていなければその値を使う。
    playedMs: Math.max(
      Date.now() - play.startedAt - play.pausedMs,
      readSavedTime(play)?.playedMs ?? 0,
    ),
    since: performance.now(),
  };
  function save() {
    const time = running === clock ? measurePlayedTime(play) : null;
    if (time && !readSavedTime(play)?.ending) {
      saveTime(play.gameId, time);
    }
  }

  running = clock;
  // 隠れた後は、ページを離れる知らせが来ないまま消されることがある。
  const unsubscribeVisibility = subscribeDocumentVisibility(save);
  window.addEventListener("pagehide", save);
  return () => {
    save();
    unsubscribeVisibility();
    window.removeEventListener("pagehide", save);
    if (running === clock) {
      running = null;
    }
  };
}
