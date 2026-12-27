import type { BrowserStorage } from "@/lib/browser-storage";

export function createMemoryStorage(
  initial: Readonly<Record<string, string>> = {},
): BrowserStorage {
  const values = new Map(Object.entries(initial));
  return {
    get length() {
      return values.size;
    },
    key(index) {
      return [...values.keys()][index] ?? null;
    },
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

/** 2つのタブが見る同じ保存領域。ブラウザと同じく、一方の書き込みは `deliver` までもう一方に見えない。 */
export function createTwoTabStorages(
  initial: Readonly<Record<string, string>> = {},
) {
  const undelivered: (() => void)[] = [];

  function openTab(own: BrowserStorage, other: BrowserStorage): BrowserStorage {
    return {
      get length() {
        return own.length;
      },
      key: own.key,
      getItem: own.getItem,
      setItem(key, value) {
        own.setItem(key, value);
        undelivered.push(() => other.setItem(key, value));
      },
      removeItem(key) {
        own.removeItem(key);
        undelivered.push(() => other.removeItem(key));
      },
    };
  }

  const first = createMemoryStorage(initial);
  const second = createMemoryStorage(initial);
  return {
    tabs: [openTab(first, second), openTab(second, first)] as const,
    deliver() {
      for (const apply of undelivered.splice(0)) {
        apply();
      }
    },
  };
}
