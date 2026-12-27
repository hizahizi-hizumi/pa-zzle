import {
  createProblemId,
  type ProblemId,
  type ProblemIdentity,
} from "@pa-zzle/shared/problem-id";
import { isFiniteNumber, isRecordObject } from "@pa-zzle/shared/type-guards";
import type { GameProgress } from "@/games/play";
import { matchesShapeOf } from "@/games/play-state-shape";
import { type GameSession, isPausedMs } from "@/games/session";
import {
  isDocumentVisible,
  subscribeDocumentVisibility,
} from "@/lib/document-visibility";

type PersistablePlayState = {
  session: GameSession<unknown, unknown>;
  problemIdentity: ProblemIdentity;
  progress: GameProgress;
};

export type PlayStateCodec<State> = {
  serialize: (state: State) => unknown;
  deserialize: (value: unknown, initial: State) => State | null;
};

type HistoryEntry<State> = State extends {
  session: { history: readonly (infer Entry)[] };
}
  ? Entry
  : never;

type PlayStateReading<State extends PersistablePlayState> = {
  codec?: PlayStateCodec<State>;
  /** 始めたばかりのプレイの履歴は空で、1手分の形が分からない。渡されたセッションから1手分を作って見本にする。 */
  createHistoryEntry: [HistoryEntry<State>] extends [never]
    ? null
    : (session: State["session"]) => HistoryEntry<State>;
  /** 渡さなければクリアした時刻とする。 */
  getClockEndedAt?: (session: State["session"]) => number | null;
};

const storagePrefix = "pa-zzle.active-play.v1.";

const sessionsReplacingUnreadablePlay = new WeakSet<object>();

export function replacesUnreadablePlay(session: object): boolean {
  return sessionsReplacingUnreadablePlay.has(session);
}

export function restorePlayState<State extends PersistablePlayState>(
  gameId: string,
  problemId: ProblemId | undefined,
  createInitialState: () => State,
  reading: PlayStateReading<State>,
): State {
  const initial = createInitialState();
  if (problemId === undefined) return initial;
  const saved = findSavedPlay(gameId, problemId);
  if (saved === null) return initial;

  const restored = readPlayState(saved.state, problemId, initial, reading);
  if (restored === null) {
    sessionsReplacingUnreadablePlay.add(initial.session);
    return initial;
  }
  const pausedMs = measureSavedPause(saved, Date.now());
  const { getClockEndedAt = ({ clearedAt }) => clearedAt } = reading;
  // 時計が止まった後に遊び方を開いても、決まった経過時間は変えない。
  return pausedMs === 0 || getClockEndedAt(restored.session) !== null
    ? restored
    : {
        ...restored,
        session: {
          ...restored.session,
          pausedMs: (restored.session.pausedMs ?? 0) + pausedMs,
        },
      };
}

function measureSavedPause(
  { pausedMs, pausedAt }: Record<string, unknown>,
  now: number,
): number {
  return (
    (isPausedMs(pausedMs) ? (pausedMs ?? 0) : 0) +
    // 端末の時計が戻ると、止めていた時間が負になる。
    (isFiniteNumber(pausedAt) ? Math.max(0, now - pausedAt) : 0)
  );
}

function findSavedPlay(
  gameId: string,
  problemId: ProblemId,
): Record<string, unknown> | null {
  try {
    const text = window.sessionStorage.getItem(`${storagePrefix}${gameId}`);
    const saved: unknown = text === null ? null : JSON.parse(text);
    return isRecordObject(saved) && saved.problemId === problemId
      ? saved
      : null;
  } catch {
    return null;
  }
}

function readPlayState<State extends PersistablePlayState>(
  saved: unknown,
  problemId: ProblemId,
  initial: State,
  { codec, createHistoryEntry }: PlayStateReading<State>,
): State | null {
  try {
    const candidate = codec ? codec.deserialize(saved, initial) : saved;
    if (
      !isRecordObject(candidate) ||
      !isRecordObject(candidate.session) ||
      !isRecordObject(candidate.problemIdentity) ||
      createProblemId(candidate.problemIdentity) !== problemId ||
      typeof candidate.session.startedAt !== "number" ||
      !Number.isFinite(candidate.session.startedAt) ||
      candidate.session.startedAt <= 0 ||
      !isPausedMs(candidate.session.pausedMs) ||
      !["playing", "cleared"].includes(String(candidate.session.status)) ||
      !["playing", "clearing", "result"].includes(String(candidate.progress)) ||
      // 問題集更新で異なる盤面になった場合は古い入力を復元しない。
      JSON.stringify(candidate.session.problem) !==
        JSON.stringify(initial.session.problem)
    ) {
      return null;
    }
    const restored = candidate as unknown as State;
    const sample = createHistoryEntry
      ? {
          ...initial,
          session: {
            ...initial.session,
            history: [createHistoryEntry(initial.session)],
          },
        }
      : initial;
    if (
      !matchesShapeOf(toSavedForm(sample, codec), toSavedForm(restored, codec))
    ) {
      return null;
    }
    // クリア直後の再読み込みでは結果の確定をやり直せるようにする。
    return restored.session.status === "cleared"
      ? { ...restored, progress: "result" }
      : restored;
  } catch {
    return null;
  }
}

function toSavedForm<State>(
  state: State,
  codec: PlayStateCodec<State> | undefined,
): unknown {
  return JSON.parse(JSON.stringify(codec ? codec.serialize(state) : state));
}

export function savePlayState<State extends PersistablePlayState>(
  gameId: string,
  problemId: ProblemId | undefined,
  state: State,
  codec?: PlayStateCodec<State>,
): void {
  if (problemId === undefined) return;
  const key = `${storagePrefix}${gameId}`;
  try {
    if (state.progress === "result") {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(
        key,
        JSON.stringify({
          problemId,
          state: codec ? codec.serialize(state) : state,
        }),
      );
    }
  } catch {}
}

/** 戻り値を呼ぶまで、画面が見えている間だけ、保存した途中のプレイの時計を止める。 */
export function pauseSavedPlay(
  gameId: string,
  problemId: ProblemId,
): () => void {
  function update(
    change: (saved: Record<string, unknown>) => Record<string, unknown>,
  ) {
    const saved = findSavedPlay(gameId, problemId);
    if (saved === null) return;
    try {
      window.sessionStorage.setItem(
        `${storagePrefix}${gameId}`,
        JSON.stringify(change(saved)),
      );
    } catch {}
  }
  function pause() {
    // プレイ画面は前の画面の後始末より先に盤面を読むので、止めている間に読まれても止めた時間が分かる形で残す。
    update((saved) => ({ pausedAt: Date.now(), ...saved }));
  }
  function resume() {
    update(({ pausedAt, ...saved }) => ({
      ...saved,
      pausedMs: measureSavedPause({ ...saved, pausedAt }, Date.now()),
    }));
  }

  function follow() {
    if (isDocumentVisible()) pause();
    else resume();
  }

  // 画面を離れるときは必ず消える。残っていれば、アプリが落ちていて、いつまで開いていたかが分からない。
  update(({ pausedAt: _pausedAt, ...saved }) => saved);
  follow();
  const unsubscribeVisibility = subscribeDocumentVisibility(follow);
  window.addEventListener("pagehide", resume);
  window.addEventListener("pageshow", follow);
  return () => {
    unsubscribeVisibility();
    window.removeEventListener("pagehide", resume);
    window.removeEventListener("pageshow", follow);
    resume();
  };
}

export function hasSavedPlay(gameId: string, problemId: ProblemId): boolean {
  return findSavedPlay(gameId, problemId) !== null;
}

export function discardSavedPlay(gameId: string): void {
  try {
    window.sessionStorage.removeItem(`${storagePrefix}${gameId}`);
  } catch {}
}
