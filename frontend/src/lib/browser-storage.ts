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

export function listStoredKeys(
  storage: BrowserStorage,
  keyPrefix: string,
): string[] {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key?.startsWith(keyPrefix)) {
      keys.push(key);
    }
  }
  return keys;
}

export function listStoredItems(
  storage: BrowserStorage,
  keyPrefix: string,
): StoredItem[] {
  return listStoredKeys(storage, keyPrefix).flatMap((key) => {
    const value = storage.getItem(key);
    return value === null ? [] : [{ key, value }];
  });
}

export function parseStoredJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}
