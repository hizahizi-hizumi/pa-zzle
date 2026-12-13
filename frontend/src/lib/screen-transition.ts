import { prefersReducedMotion } from "@/lib/motion";

export type ScreenTransitionCarrier = {
  before?: () => Promise<void> | void;
  after?: () => Promise<void> | void;
  skip?: () => void;
};

const KIND_ATTRIBUTE = "data-screen-transition";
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
  if (event.cancelable && !event.type.startsWith("touch")) {
    event.preventDefault();
  }
}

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
  navigate: () => Promise<void> | void,
  carrier: ScreenTransitionCarrier = {},
): Promise<void> {
  if (isRunning) return;
  if (!canRunScreenTransition()) {
    await navigate();
    return;
  }

  isRunning = true;
  const root = document.documentElement;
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
    finish();
    await navigate();
    throw error;
  }

  let carried: Promise<void> | void;
  transition = document.startViewTransition(async () => {
    await Promise.race([navigate(), wait(COMMIT_TIMEOUT_MS)]);
    carried = carrier.after?.();
    root.setAttribute(ARRIVED_ATTRIBUTE, "");
  });
  transition.ready.catch(() => {});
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
