import type { GameProgress } from "@/games/play";
import { matchesShapeOf } from "@/games/play-state-shape";
import {
  createProblemId,
  type ProblemId,
  type ProblemIdentity,
} from "@/games/problem-id";
import type { GameSession } from "@/games/session";
import { isRecordObject } from "@/lib/type-guards";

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
  return restored;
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

export function hasSavedPlay(gameId: string, problemId: ProblemId): boolean {
  return findSavedPlay(gameId, problemId) !== null;
}

export function discardSavedPlay(gameId: string): void {
  try {
    window.sessionStorage.removeItem(`${storagePrefix}${gameId}`);
  } catch {}
}
