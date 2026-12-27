import type { DataRouter, To } from "react-router";
import {
  type ScreenTransitionKind,
  screenTransitionKind,
} from "@/app/navigation/screen-transition-kind";
import {
  runScreenTransition,
  type ScreenTransitionCarrier,
} from "@/lib/screen-transition";
import "@/app/shell/screen-transitions.css";

function pathnameOf(to: To | null): string | null {
  if (to === null) return null;
  if (typeof to === "string") {
    return new URL(to, window.location.href).pathname;
  }
  return to.pathname ?? window.location.pathname;
}

export type ScreenTransitionCarriers = Partial<
  Record<ScreenTransitionKind, ScreenTransitionCarrier>
>;

export function installScreenTransitions(
  router: DataRouter,
  carriers: ScreenTransitionCarriers,
): void {
  const navigate = router.navigate.bind(router);

  function navigateWithTransition(to: To | number | null, options?: object) {
    const toPathname = typeof to === "number" ? null : pathnameOf(to);
    const kind =
      toPathname === null
        ? null
        : screenTransitionKind(window.location.pathname, toPathname);
    if (kind === null) {
      return navigate(to as To, options);
    }
    return runScreenTransition(
      kind,
      ({ flushSync }) => navigate(to as To, { ...options, flushSync }),
      carriers[kind],
    );
  }

  router.navigate = navigateWithTransition as DataRouter["navigate"];
}
