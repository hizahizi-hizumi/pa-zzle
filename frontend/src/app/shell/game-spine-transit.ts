import {
  type GameIntroduction,
  introduceGame,
  toViewportInset,
} from "@/app/shell/game-introduction";
import type { ScreenTransitionCarrier } from "@/lib/screen-transition";

const SPINE_SELECTOR = '[data-screen-shared="spine"]';
const PAGE_SELECTOR = '[data-screen-shared="page"]';
const SHARED_PARTS = ["spine", "silhouette"] as const;
const OPENING_SPINE_SELECTOR = "[data-shelf-slide][data-opening] .game-spine";
const SHELF_SPINE_SELECTOR = "[data-shelf-slide] .game-spine";

function readRect(selector: string): DOMRect | null {
  return document.querySelector(selector)?.getBoundingClientRect() ?? null;
}

function clearCarried() {
  for (const part of SHARED_PARTS) {
    for (const carried of document.querySelectorAll<HTMLElement>(
      `[data-screen-shared="${part}"]`,
    )) {
      delete carried.dataset.screenShared;
    }
  }
}

/** 見えている隣の背表紙に、動く向きと、別々に写し取らせる名前を付ける。 */
function markShelfNeighbours(carried: DOMRect | null) {
  if (carried === null) return;
  // 印を付けるたびに位置を測ると、1冊ごとに画面全体の計算がやり直されるので、先に全部を測る。
  const spines = Array.from(
    document.querySelectorAll<HTMLElement>(SHELF_SPINE_SELECTOR),
    (spine) => ({ spine, rect: spine.getBoundingClientRect() }),
  );
  for (const [index, { spine, rect }] of spines.entries()) {
    const isInView = rect.right > 0 && rect.left < window.innerWidth;
    if (!isInView || spine.matches(SPINE_SELECTOR)) continue;
    spine.dataset.shelfSide = rect.left < carried.left ? "before" : "after";
    spine.style.setProperty("--shelf-spine-name", `shelf-spine-${index}`);
  }
}

type OpenedBook = { spine: DOMRect; page: DOMRect };

function readOpenedBook(): OpenedBook | null {
  const spine = readRect(SPINE_SELECTOR);
  const page = readRect(PAGE_SELECTOR);
  return spine === null || page === null ? null : { spine, page };
}

const DISTANCE_NAMES = [
  "--screen-book-dx",
  "--screen-book-dy",
  "--screen-page-extra-height",
  "--screen-shelf-before-dx",
  "--screen-shelf-after-dx",
] as const;

function handDistances(shelved: DOMRect | null, opened: OpenedBook | null) {
  const { style } = document.documentElement;
  if (shelved === null || opened === null) {
    for (const name of DISTANCE_NAMES) style.removeProperty(name);
    return;
  }
  const { spine, page } = opened;
  const distances: Record<(typeof DISTANCE_NAMES)[number], number> = {
    "--screen-book-dx": shelved.left - spine.left,
    "--screen-book-dy": shelved.top - page.top,
    "--screen-page-extra-height": page.height - shelved.height,
    // 棚の背表紙が、どちらの端でも画面の外へ出切る距離。
    "--screen-shelf-before-dx": shelved.left,
    "--screen-shelf-after-dx": window.innerWidth - shelved.right,
  };
  for (const name of DISTANCE_NAMES) {
    style.setProperty(name, `${distances[name]}px`);
  }
}

let introduction: GameIntroduction | null = null;

export const gameSpineEnterCarrier: ScreenTransitionCarrier = {
  before() {
    const spine = document.querySelector<HTMLElement>(OPENING_SPINE_SELECTOR);
    introduction = spine === null ? null : introduceGame(spine);
    return introduction?.shown;
  },
  after() {
    const { style } = document.documentElement;
    const spine = readOpenedBook()?.spine ?? null;
    if (introduction === null || spine === null) {
      style.removeProperty("--screen-introduction-to");
    } else {
      style.setProperty("--screen-introduction-to", toViewportInset(spine));
    }
    introduction?.remove();
    introduction = null;
  },
  skip() {
    introduction?.skip();
  },
};

let openedBefore: OpenedBook | null = null;
let openedPath: string | null = null;

/** 棚に無いゲームから戻ると、別のゲームの背表紙が中央にある。その背表紙を、開いていた本として動かさない。 */
function releaseOtherGameSpine() {
  const spine = document.querySelector(SPINE_SELECTOR);
  if (spine?.closest("a")?.getAttribute("href") !== openedPath) clearCarried();
}

export const gameSpineLeaveCarrier: ScreenTransitionCarrier = {
  before() {
    openedBefore = readOpenedBook();
    openedPath = window.location.pathname.replace(/\/+$/, "");
  },
  after() {
    releaseOtherGameSpine();
    const shelved = readRect(SPINE_SELECTOR);
    markShelfNeighbours(shelved);
    handDistances(shelved, openedBefore);
  },
};
