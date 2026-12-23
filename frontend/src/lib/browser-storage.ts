export type BrowserStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "key" | "length"
>;

type StoredItem = { key: string; value: string };

export function getDefaultStorage(): BrowserStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function listStoredItems(
  storage: BrowserStorage,
  keyPrefix: string,
): StoredItem[] {
  const items: StoredItem[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith(keyPrefix)) {
      continue;
    }
    const value = storage.getItem(key);
    if (value !== null) {
      items.push({ key, value });
    }
  }
  return items;
}

export function parseStoredJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}
