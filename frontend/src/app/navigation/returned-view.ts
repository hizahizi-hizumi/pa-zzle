import { useEffectEvent, useLayoutEffect, useState } from "react";
import { matchPath, useLocation } from "react-router";

const RETURNING_PATHS = [
  "/settings/*",
  "/about/*",
  "/home-screen",
  "/puzzles/:game/performance",
];

// 履歴の1件ごとに持ち、同じ画面を新しく開いたときには使わない。
const views = new Map<string, unknown>();

function isReturningScreen(pathname: string): boolean {
  return RETURNING_PATHS.some((path) => matchPath(path, pathname) !== null);
}

/** `RETURNING_PATHS` の画面を開いてからこの画面へ戻ったときに、離れたときに `readView` が返した値を返す。 */
export function useReturnedView<View>(readView: () => View): View | null {
  const { key } = useLocation();
  const [returnedView] = useState(
    () => (views.get(key) as View | undefined) ?? null,
  );
  const readLeftView = useEffectEvent(readView);

  // 台紙の位置などを要素から読めるよう、画面の要素が除かれる前に残す。
  useLayoutEffect(() => {
    return () => {
      // 画面が替わるときには、URL は移った先のものになっている。
      if (isReturningScreen(window.location.pathname)) {
        views.set(key, readLeftView());
      } else {
        views.delete(key);
      }
    };
  }, [key]);

  return returnedView;
}
