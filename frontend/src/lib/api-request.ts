const REQUEST_TIMEOUT_MS = 60_000;

export function postToApi(
  path: string,
  body: unknown,
  { keepalive = false }: { keepalive?: boolean } = {},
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
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}
