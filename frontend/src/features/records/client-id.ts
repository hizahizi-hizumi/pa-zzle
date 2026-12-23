import { type BrowserStorage, getDefaultStorage } from "@/lib/browser-storage";

const CLIENT_ID_KEY = "pa-zzle.client-id.v1";

export function getClientId(
  storage: BrowserStorage | null = getDefaultStorage(),
): string | null {
  if (!storage) {
    return null;
  }
  try {
    const stored = storage.getItem(CLIENT_ID_KEY);
    if (stored) {
      return stored;
    }
    const created = crypto.randomUUID();
    storage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    // 保存できない ID を返すと、呼ぶたびに別の端末に見える。
    return null;
  }
}
