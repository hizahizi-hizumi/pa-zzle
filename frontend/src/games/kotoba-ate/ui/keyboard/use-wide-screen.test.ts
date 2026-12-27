import {
  act,
  cleanup,
  type RenderHookResult,
  renderHook,
} from "@testing-library/react";
import { useWideScreen } from "@/games/kotoba-ate/ui/keyboard/use-wide-screen";

let matches: boolean;
let listeners: Set<() => void>;

function resize(wide: boolean): void {
  matches = wide;
  for (const listener of listeners) {
    listener();
  }
}

beforeEach(() => {
  matches = false;
  listeners = new Set();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return matches;
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useWideScreen", () => {
  let hook: RenderHookResult<boolean, unknown>;

  beforeEach(() => {
    hook = renderHook(useWideScreen);
  });

  test("画面の広さが変わると、値を替えること", () => {
    const before = hook.result.current;
    act(() => resize(true));
    const widened = hook.result.current;
    act(() => resize(false));

    const narrowed = hook.result.current;

    expect([before, widened, narrowed]).toEqual([false, true, false]);
  });

  test("外すと、知らせを受けるのをやめること", () => {
    const subscribed = listeners.size;
    hook.unmount();

    const remaining = listeners.size;

    expect([subscribed, remaining]).toEqual([1, 0]);
  });
});
