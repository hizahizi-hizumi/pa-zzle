import { ApiError } from "./api-response";
import type { WorkerEnv } from "./worker-env";

function matchesHost(hostname: string, pattern: string): boolean {
  return pattern.startsWith("*")
    ? hostname.endsWith(pattern.slice(1))
    : hostname === pattern;
}

/** 本番の設定で作られた版にもプレビューの URL が付くので、その URL から本番の DB を使わせない。 */
export function assertApiHost(
  request: Request,
  { API_HOST }: Pick<WorkerEnv, "API_HOST">,
): void {
  const { hostname } = new URL(request.url);
  if (!API_HOST || !matchesHost(hostname, API_HOST)) {
    throw new ApiError(403, "host-not-allowed");
  }
}

export function assertSameOrigin(request: Request): void {
  // Access の Cookie は、ほかのサイトからの送信にも付くことがある。
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    throw new ApiError(403, "origin-not-allowed");
  }
}

export function assertJsonContent(request: Request): void {
  const mediaType = request.headers.get("Content-Type")?.split(";")[0]?.trim();
  if (mediaType?.toLowerCase() !== "application/json") {
    throw new ApiError(415, "unsupported-media-type");
  }
}

async function readTextWithin(
  request: Request,
  maxBytes: number,
): Promise<string> {
  const decoder = new TextDecoder();
  let text = "";
  let receivedBytes = 0;
  for await (const chunk of request.body ?? []) {
    receivedBytes += chunk.byteLength;
    // Content-Length は無いことも偽られることもあるので、届いた分を数える。
    if (receivedBytes > maxBytes) {
      throw new ApiError(413, "payload-too-large");
    }
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<unknown> {
  const text = await readTextWithin(request, maxBytes);
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "invalid-request");
  }
}
