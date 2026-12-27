import type {
  PostSync,
  SyncReply,
} from "@/features/records/sync/sync-transport";

const STALLED_AFTER_MS_START = 10_000;

type PendingRequest = { startedAt: number; controller: AbortController };

type ResendablePost = {
  post: PostSync;
  /** 返事を待っている要求が止まっていれば、届かなかったものとして終わらせる。 */
  giveUpIfStalled: () => void;
  /** 送受信を終えたら呼び、次にやめるまで待つ時間を元へ戻す。1往復ごとに戻すと、遅いのがその次の往復だけのときに、いつまでも終わらない。 */
  resetPatience: () => void;
};

export function createResendablePost(
  send: (
    request: Parameters<PostSync>[0],
    options: { cancelSignal: AbortSignal },
  ) => Promise<SyncReply>,
): ResendablePost {
  let pending: PendingRequest | null = null;
  // 止まっているのか遅いだけなのかは見分けられない。やめるたびに長く待ち、遅い通信でもいつかは終わるようにする。
  let stalledAfterMs = STALLED_AFTER_MS_START;

  function giveUp(request: PendingRequest) {
    if (request === pending && !request.controller.signal.aborted) {
      stalledAfterMs *= 2;
      request.controller.abort();
    }
  }

  return {
    async post(request) {
      const current = {
        startedAt: performance.now(),
        controller: new AbortController(),
      };
      pending = current;
      try {
        return await send(request, { cancelSignal: current.controller.signal });
      } finally {
        pending = null;
      }
    },
    giveUpIfStalled() {
      const request = pending;
      if (request) {
        const waitedMs = performance.now() - request.startedAt;
        window.setTimeout(
          () => giveUp(request),
          Math.max(0, stalledAfterMs - waitedMs),
        );
      }
    },
    resetPatience() {
      stalledAfterMs = STALLED_AFTER_MS_START;
    },
  };
}
