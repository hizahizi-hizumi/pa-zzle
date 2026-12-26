const REQUEST_TIMEOUT_MS = 60_000;

type ApiRequestOptions = {
  keepalive?: boolean;
  /** 待つ上限より早く要求をやめる。 */
  cancelSignal?: AbortSignal;
};

// AbortSignal.any は Safari 17.4 より前に無い。
function createRequestSignal(cancelSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  if (!cancelSignal) {
    return timeoutSignal;
  }
  const controller = new AbortController();
  for (const signal of [timeoutSignal, cancelSignal]) {
    signal.addEventListener("abort", () => controller.abort(signal.reason));
  }
  return controller.signal;
}

export function postToApi(
  path: string,
  body: unknown,
  { keepalive = false, cancelSignal }: ApiRequestOptions = {},
): Promise<Response> {
  return fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Cloudflare Access は、これがあるとログイン切れを転送ではなく 401 で返す。
      "X-Requested-With": "XMLHttpRequest",
    },
    body: JSON.stringify(body),
    redirect: "manual",
    keepalive,
    signal: createRequestSignal(cancelSignal),
  });
}
