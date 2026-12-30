export type HomeScreenGuidePlatform = "iphone" | "android";

const seenStorageKey = "pa-zzle.home-screen-guide-seen.v1";
const listeners = new Set<() => void>();
let seen = false;

function findPhonePlatform(userAgent: string): HomeScreenGuidePlatform | null {
  if (/\biPhone\b/.test(userAgent)) return "iphone";
  // Android のタブレットの User-Agent には Mobile が付かない。
  return /\bAndroid\b.*\bMobile\b/.test(userAgent) ? "android" : null;
}

function isOpenedFromHomeScreen(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches ?? false;
}

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(seenStorageKey) !== null;
  } catch {
    return false;
  }
}

function getPlatform(): HomeScreenGuidePlatform | null {
  return isOpenedFromHomeScreen()
    ? null
    : findPhonePlatform(navigator.userAgent);
}

function isUnseen(): boolean {
  // 購読していない間にほかのタブで手順を開いたことも拾えるよう、見るまでは保存先を読み直す。
  seen ||= readSeen();
  return !seen && getPlatform() !== null;
}

function notify(): void {
  for (const listener of listeners) listener();
}

function onStorage(event: StorageEvent): void {
  if (event.key !== seenStorageKey && event.key !== null) return;
  notify();
}

function markSeen(): void {
  seen = true;
  try {
    window.localStorage.setItem(seenStorageKey, "true");
  } catch {
    // 保存できない環境でも、今開いている間は印を消したままにする。
  }
  notify();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export const homeScreenGuide = { getPlatform, isUnseen, markSeen, subscribe };

export const _private = {
  findPhonePlatform,
  resetCache() {
    seen = false;
  },
};
