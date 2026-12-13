import { Outlet, type UIMatch, useLocation, useMatches } from "react-router";

// biome-ignore lint/style/noRestrictedImports: _app is the router root layout and composes the application shell.
import { AppShell } from "@/app/shell/AppShell";
import { NotFoundView } from "@/views/NotFoundView";


function isNotFoundMatch(match: UIMatch | undefined): boolean {
  return match?.params["*"] !== undefined;
}




function isPagelessMatch(match: UIMatch | undefined): boolean {
  return match !== undefined && /^\d+(-\d+)*$/.test(match.id);
}


function isViewportRoute(match: UIMatch | undefined): boolean {
  return match?.id !== undefined && /^puzzles\/[^/]+\/index$/.test(match.id);
}

export default function AppPage() {
  const location = useLocation();
  const matches = useMatches();
  const isPageless = isPagelessMatch(matches.at(-1));
  const contentLayout =
    isNotFoundMatch(matches.at(-1)) || isPageless
      ? "fill"
      : isViewportRoute(matches.at(-1))
        ? "viewport"
        : location.pathname === "/"
          ? "full"
          : "contained";

  return (
    <AppShell contentLayout={contentLayout}>
      {isPageless ? <NotFoundView /> : <Outlet />}
    </AppShell>
  );
}
