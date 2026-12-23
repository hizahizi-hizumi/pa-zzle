import { useSyncExternalStore } from "react";

/** 試作の色の案。now は今の画面。 */
export const palettes = [
  { id: "yoru", name: "夜", dot: "#f0c25a" },
  { id: "ai", name: "藍", dot: "#1b3a63" },
  { id: "shu", name: "朱", dot: "#bd2c1c" },
  { id: "now", name: "今", dot: "#9a9a93" },
] as const;

export type PaletteId = (typeof palettes)[number]["id"];

const listeners = new Set<() => void>();

function readInitial(): PaletteId {
  const asked = new URLSearchParams(window.location.search).get("color");
  return palettes.find(({ id }) => id === asked)?.id ?? "yoru";
}

let current: PaletteId = readInitial();
document.documentElement.dataset.rc = current;

export function selectPalette(id: PaletteId): void {
  current = id;
  document.documentElement.dataset.rc = id;
  for (const listener of listeners) {
    listener();
  }
}

export function usePalette(): PaletteId {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
