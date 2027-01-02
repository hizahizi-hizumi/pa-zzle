import type { ScreenLocation } from "@pa-zzle/shared/error-reports/error-report-contract";
import { isRegisteredFeature } from "@/lib/feature-flags";

const gameScreens = {
  play: "play",
  "how-to": "how-to",
  tutorial: "tutorial",
  result: "result",
  performance: "performance",
} as const;

function isGameScreen(segment: string): segment is keyof typeof gameScreens {
  return Object.hasOwn(gameScreens, segment);
}

export function describeScreen(pathname: string): ScreenLocation {
  const [area, first, second, third] = pathname.split("/").filter(Boolean);
  const nowhere = { gameId: null, problemId: null };
  // 無いゲームの名前は、URL に打ち込まれた文字なので残さない。
  if (area === "puzzles" && isRegisteredFeature(`/puzzles/${first}`)) {
    const screen =
      second === undefined
        ? "game-home"
        : isGameScreen(second)
          ? gameScreens[second]
          : "other";
    return {
      screen,
      gameId: first ?? null,
      problemId: screen === "play" ? (third ?? null) : null,
    };
  }
  switch (area) {
    case undefined:
      return { ...nowhere, screen: "home" };
    case "records":
      return { ...nowhere, screen: "records" };
    case "settings":
      return { ...nowhere, screen: "settings" };
    case "home-screen":
      return { ...nowhere, screen: "home-screen" };
    case "about":
      return {
        ...nowhere,
        screen: first === "licenses" ? "licenses" : "about",
      };
    default:
      return { ...nowhere, screen: "other" };
  }
}
