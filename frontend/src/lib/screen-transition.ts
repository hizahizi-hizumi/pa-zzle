import { prefersReducedMotion } from "@/lib/motion";

export type ScreenTransitionCarrier = {
  before?: () => Promise<void> | void;
  /** `screensSwapped` は、画面を入れ替える動きが終わるか飛ばされ、行き来した先の画面がそのまま見えたところで果たされる。 */
  after?: (screensSwapped: Promise<void>) => Promise<void> | void;
  /** 動きを飛ばした後は `after` の完了を待たせない。 */
  skip?: () => void;
  /** 動きを見せずに行き来するとき、ほかの代わりに、行き来の前に1度だけ呼ぶ。 */
  withoutMotion?: () => void;
};

const KIND_ATTRIBUTE = "data-screen-transition";
// 遷移先を描き終えた後に付ける。遷移先の表示にだけ当てる動きを、遷移元の表示へ当てないために使う。
const ARRIVED_ATTRIBUTE = "data-screen-arrived";
const COMMIT_TIMEOUT_MS = 1500;

let isRunning = false;
const endWaiters = new Set<() => void>();

export function isScreenTransitionRunning(): boolean {
  return isRunning;
}

export function afterScreenTransition(onEnd: () => void): () => void {
  if (!isRunning) {
    onEnd();
    return function cancelNothing() {};
  }
  endWaiters.add(onEnd);
  return function cancel() {
    endWaiters.delete(onEnd);
  };
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const MENU_SELECTOR = '[role="menu"]';
const MENU_CLOSE_TIMEOUT_MS = 300;

// メニューの項目から起きた行き来では、閉じかけのメニューが遷移元の姿に写り込むので、閉じてから動かす。
async function menusClosed(): Promise<void> {
  const deadline = performance.now() + MENU_CLOSE_TIMEOUT_MS;
  while (
    document.querySelector(MENU_SELECTOR) !== null &&
    performance.now() < deadline
  ) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

const PRESS_EVENTS = [
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "touchstart",
  "touchend",
  "click",
] as const;
const SKIP_PRESS_SWALLOW_MS = 500;

function swallow(event: Event) {
  event.stopPropagation();
  // タッチのイベントは passive で届く場合がある。続く click を捨てるので、既定の動作を止める必要はない。
  if (event.cancelable && !event.type.startsWith("touch")) {
    event.preventDefault();
  }
}

// 動きを飛ばした押下が、動きの下にある画面の操作として届かないよう、その押下が click になるまでを捨てる。
function swallowSkippingPress(): void {
  function stop() {
    for (const type of PRESS_EVENTS) {
      window.removeEventListener(type, swallow, true);
    }
    window.removeEventListener("click", stop, true);
  }
  for (const type of PRESS_EVENTS) {
    window.addEventListener(type, swallow, true);
  }
  window.addEventListener("click", stop, true);
  setTimeout(stop, SKIP_PRESS_SWALLOW_MS);
}

export function canRunScreenTransition(): boolean {
  return (
    !isRunning &&
    typeof document.startViewTransition === "function" &&
    !prefersReducedMotion() &&
    document.querySelector('[role="dialog"][data-state="open"]') === null
  );
}

export async function runScreenTransition(
  kind: string,
  navigate: (options: { flushSync: boolean }) => Promise<void> | void,
  carrier: ScreenTransitionCarrier = {},
): Promise<void> {
  if (isRunning) return;
  if (!canRunScreenTransition()) {
    carrier.withoutMotion?.();
    await navigate({ flushSync: false });
    return;
  }

  isRunning = true;
  const root = document.documentElement;
  // 行き来を起こした操作のあと、動きが始まる前に画面が入れ替わる。その間の押下も、行き来した先の画面の操作として受けず、動きを飛ばす操作として受ける。
  let transition: ViewTransition | undefined;
  let skipsOnStart = false;
  function skip() {
    carrier.skip?.();
    if (transition === undefined) {
      skipsOnStart = true;
    } else {
      transition.skipTransition();
    }
  }
  function skipByPress(event: Event) {
    swallow(event);
    swallowSkippingPress();
    skip();
  }
  // ブラウザやOSの操作に使う組み合わせのキーは、飛ばす操作として受けず、止めない。
  function skipByKey(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    swallow(event);
    skip();
  }
  function finish() {
    window.removeEventListener("pointerdown", skipByPress, true);
    window.removeEventListener("keydown", skipByKey, true);
    root.removeAttribute(KIND_ATTRIBUTE);
    root.removeAttribute(ARRIVED_ATTRIBUTE);
    isRunning = false;
    const waiters = Array.from(endWaiters);
    endWaiters.clear();
    for (const onEnd of waiters) onEnd();
  }
  window.addEventListener("pointerdown", skipByPress, true);
  window.addEventListener("keydown", skipByKey, true);

  try {
    await menusClosed();
    root.setAttribute(KIND_ATTRIBUTE, kind);
    await carrier.before?.();
  } catch (error) {
    // 行き来の前の動きに失敗しても、行き来そのものは止めない。
    finish();
    await navigate({ flushSync: false });
    throw error;
  }

  let carried: Promise<void> | void;
  let markScreensSwapped: (() => void) | undefined;
  const screensSwapped = new Promise<void>((resolve) => {
    markScreensSwapped = resolve;
  });
  transition = document.startViewTransition(async () => {
    await Promise.race([
      // 遷移先を一度に描き切ってから動かすので、分けて描かせない。
      navigate({ flushSync: true }),
      wait(COMMIT_TIMEOUT_MS),
    ]);
    carried = carrier.after?.(screensSwapped);
    root.setAttribute(ARRIVED_ATTRIBUTE, "");
  });
  // 動きが始まる前に飛ばすと `ready` が拒否される。動きの始まりは待たないので、拒否を受けて捨てる。
  transition.ready.catch(() => {});
  transition.finished.then(markScreensSwapped, markScreensSwapped);
  if (skipsOnStart) transition.skipTransition();
  void Promise.allSettled([
    transition.finished,
    transition.updateCallbackDone.then(() => carried),
  ]).then(finish);

  await transition.updateCallbackDone;
}

function resetForTest(): void {
  isRunning = false;
}

export const _private = { resetForTest };
