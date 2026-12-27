import {
  redactErrorMessage,
  selectCodeLocations,
} from "@pa-zzle/shared/error-reports/error-redaction";
import type { ErrorDescription } from "@pa-zzle/shared/error-reports/error-report-contract";

const STACK_LINE_MAX_LENGTH = 500;

function toOwnPath(url: string): string | null {
  try {
    const { origin, pathname } = new URL(url);
    return origin === window.location.origin ? pathname : null;
  } catch {
    return null;
  }
}

/** アプリの外の位置は null。 */
function parseStackLocations(stack: string): (string | null)[] {
  return stack.split("\n").flatMap((line) => {
    // 位置の行は短い。長い行は、例外の文が並んだもの。
    if (line.length > STACK_LINE_MAX_LENGTH) {
      return [];
    }
    // Chromium は `at 名前 (URL:行:桁)`、Safari と Firefox は `名前@URL:行:桁`。
    const [, url, position] =
      /(?:^\s*at |@)(?:.*[\s(])?(\S*?)(:\d+:\d+)\)?$/.exec(line) ?? [];
    if (url === undefined) {
      return [];
    }
    const path = toOwnPath(url);
    return [path && `${path}${position}`];
  });
}

/** ブラウザの拡張機能など、このアプリの外だけで起きた例外は null。 */
function describeStack(stack: string): string[] | null {
  const locations = parseStackLocations(stack);
  const ownLocations = selectCodeLocations(locations);
  return locations.length > 0 && ownLocations.length === 0
    ? null
    : ownLocations;
}

export function describeThrown(thrown: unknown): ErrorDescription | null {
  if (!(thrown instanceof Error)) {
    return {
      name: null,
      message: typeof thrown === "string" ? redactErrorMessage(thrown) : null,
      codeLocations: [],
    };
  }
  const codeLocations = describeStack(String(thrown.stack ?? ""));
  return (
    codeLocations && {
      name: thrown.name,
      message: redactErrorMessage(thrown.message),
      codeLocations,
    }
  );
}

export function describeErrorEvent({
  error,
  message,
  filename,
  lineno,
  colno,
}: ErrorEvent): ErrorDescription | null {
  if (error !== null && error !== undefined) {
    return describeThrown(error);
  }
  // 例外を伴わない通知は、ほかのサイトのスクリプトの例外か、ブラウザの無害な警告のことが多い。
  const codeLocations = describeStack(`@${filename}:${lineno}:${colno}`);
  return codeLocations?.length
    ? { name: null, message: redactErrorMessage(message), codeLocations }
    : null;
}

export function describeFailedResource(
  element: Element,
): ErrorDescription | null {
  const url = element.getAttribute("src") ?? element.getAttribute("href");
  if (url === null) {
    return null;
  }
  const { origin, pathname } = new URL(url, window.location.origin);
  if (origin !== window.location.origin) {
    return null;
  }
  const message = redactErrorMessage(
    `Failed to load <${element.localName}>: ${pathname}`,
  );
  return message === null ? null : { name: null, message, codeLocations: [] };
}
