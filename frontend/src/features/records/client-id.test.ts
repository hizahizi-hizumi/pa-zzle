import { getClientId } from "@/features/records/client-id";
import type { BrowserStorage } from "@/lib/browser-storage";
import { createMemoryStorage } from "@/testing/browser-storage";

describe("getClientId", () => {
  let storage: BrowserStorage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("同じ端末では同じIDを返すこと", () => {
    const ids = [getClientId(storage), getClientId(storage)];

    expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(ids[1]).toBe(ids[0]);
  });

  describe("IDを保存できない場合", () => {
    beforeEach(() => {
      vi.spyOn(storage, "setItem").mockImplementation(() => {
        throw new DOMException("quota", "QuotaExceededError");
      });
    });

    test("IDを返さないこと", () => {
      const id = getClientId(storage);

      expect(id).toBeNull();
    });
  });

  describe("乱数のIDを作れない場合", () => {
    beforeEach(() => {
      vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
        throw new TypeError("not a function");
      });
    });

    test("IDを返さないこと", () => {
      const id = getClientId(storage);

      expect(id).toBeNull();
    });
  });
});
