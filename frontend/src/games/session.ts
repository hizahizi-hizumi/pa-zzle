import { isNonNegativeFiniteNumber } from "@pa-zzle/shared/type-guards";

export type GameSessionStatus = "playing" | "cleared";

export type GameSession<Problem, PuzzleState> = {
  status: GameSessionStatus;
  problem: Problem;
  puzzleState: PuzzleState;
  startedAt: number;
  clearedAt: number | null;
  /** 時計を止めていた時間の合計。一度も止めていなければ持たない。 */
  pausedMs?: number;
};

export type SessionTiming = Pick<
  GameSession<unknown, unknown>,
  "startedAt" | "clearedAt" | "pausedMs"
>;

export function isPausedMs(value: unknown): value is number | undefined {
  return value === undefined || isNonNegativeFiniteNumber(value);
}

export function getSessionElapsedMs(
  session: SessionTiming,
  now: number,
): number {
  return Math.max(
    0,
    (session.clearedAt ?? now) - session.startedAt - (session.pausedMs ?? 0),
  );
}

export function getClearedSessionElapsedMs(
  session: SessionTiming & Pick<GameSession<unknown, unknown>, "status">,
): number | null {
  return session.status === "cleared" && session.clearedAt !== null
    ? getSessionElapsedMs(session, session.clearedAt)
    : null;
}
