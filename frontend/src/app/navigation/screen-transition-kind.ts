export type ScreenTransitionKind =
  | "enter-game"
  | "leave-game"
  | "enter-piece"
  | "open"
  | "settle"
  | "return"
  | "close";

type Screen = "home" | "game-home" | "play" | "result";

function screenOf(pathname: string): Screen | null {
  const path = pathname.replace(/\/+$/, "");
  if (path === "") return "home";
  if (/^\/puzzles\/[^/]+$/.test(path)) return "game-home";
  if (/^\/puzzles\/[^/]+\/play\/[^/]+$/.test(path)) return "play";
  if (/^\/puzzles\/[^/]+\/result\/[^/]+$/.test(path)) return "result";
  return null;
}

const KINDS: Partial<
  Record<Screen, Partial<Record<Screen, ScreenTransitionKind>>>
> = {
  home: { "game-home": "enter-game" },
  "game-home": { home: "leave-game", play: "enter-piece" },
  play: { result: "settle", home: "close" },
  result: { play: "open", "game-home": "return", home: "close" },
};

export function screenTransitionKind(
  fromPathname: string,
  toPathname: string,
): ScreenTransitionKind | null {
  const from = screenOf(fromPathname);
  const to = screenOf(toPathname);
  if (!from || !to) return null;
  return KINDS[from]?.[to] ?? null;
}
