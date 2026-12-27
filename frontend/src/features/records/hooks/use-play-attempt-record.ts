import {
  isSamePlayStart,
  type PlayAttempt,
  type PlayAttemptAbandonment,
  type PlayAttemptProgress,
  type PlayAttemptStart,
} from "@pa-zzle/shared/records/play-attempt";
import type { PlayContext } from "@pa-zzle/shared/records/play-record";
import { useEffect, useRef } from "react";
import { usePlayPresence } from "@/features/records/hooks/use-play-presence";
import {
  abandonPlayAttempt,
  startPlayAttempt,
} from "@/features/records/play-attempt-storage";
import { correctPlayTime } from "@/features/records/play-clock";
import { capturePlayContext } from "@/features/records/play-context";

type PlayAttemptSource = Pick<PlayAttempt, "gameId" | "startedAt"> & {
  start: PlayAttemptStart;
  finished: boolean;
  getProgress: (abandonedAt: number) => PlayAttemptProgress;
};

type CapturedAbandonment = {
  abandonment: PlayAttemptAbandonment;
  context: PlayContext;
};

type PendingAbandonment = {
  play: Pick<PlayAttempt, "gameId" | "startedAt">;
  cancelled: boolean;
};

export function usePlayAttemptRecord(source: PlayAttemptSource): void {
  const latest = useRef(source);
  const pendingAbandonment = useRef<PendingAbandonment | null>(null);

  // 別のプレイへ置き換えたときのクリーンアップは、前のプレイの最後に確定した状態で離脱を保存する。
  // useEffectEvent はクリーンアップより前に置き換え後の値へ切り替わるため使わず、確定後の effect で更新する。
  // 後続の effect より先に宣言し、新しいプレイの開始時にはそのプレイの状態を読めるようにする。
  useEffect(() => {
    latest.current = source;
  });

  const { gameId, startedAt } = source;
  // 試行があるのに数えた値が無いプレイを見分けるので、試行を保存する effect より先に置く。
  usePlayPresence(source, source.finished);
  useEffect(() => {
    const play = { gameId, startedAt };
    const pending = pendingAbandonment.current;
    if (pending && isSamePlayStart(pending.play, play)) {
      pending.cancelled = true;
      pendingAbandonment.current = null;
    }
    function resumeAttempt() {
      startPlayAttempt({
        ...play,
        start: latest.current.start,
        abandonment: null,
        context: capturePlayContext(play, Date.now()),
      });
    }
    resumeAttempt();

    function captureAbandonment(): CapturedAbandonment | null {
      const { finished, getProgress } = latest.current;
      const abandonedAt = correctPlayTime(play, Date.now());
      return finished
        ? null
        : {
            abandonment: { abandonedAt, progress: getProgress(abandonedAt) },
            context: capturePlayContext(play, abandonedAt),
          };
    }
    function handlePageHide(event: PageTransitionEvent) {
      if (event.persisted) return;
      const captured = captureAbandonment();
      if (captured) {
        const { abandonment, context } = captured;
        abandonPlayAttempt({ ...play, context }, abandonment);
      }
    }
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted && !latest.current.finished) {
        resumeAttempt();
      }
    }
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);

      const captured = captureAbandonment();
      if (!captured) {
        return;
      }
      const { abandonment, context } = captured;

      // StrictMode の開発時は effect を外してすぐ張り直すので、張り直されなかったときだけ保存する。
      const pending: PendingAbandonment = { play, cancelled: false };
      pendingAbandonment.current = pending;
      queueMicrotask(() => {
        if (pendingAbandonment.current === pending) {
          pendingAbandonment.current = null;
        }
        if (!pending.cancelled) {
          abandonPlayAttempt({ ...play, context }, abandonment);
        }
      });
    };
  }, [gameId, startedAt]);
}
