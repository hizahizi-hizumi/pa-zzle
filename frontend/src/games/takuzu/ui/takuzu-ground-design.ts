import { playPalette } from "@/components/play-palette";

const C: string = (globalThis as { __v?: { c?: string } }).__v?.c ?? "3";
type Palette = typeof playPalette.teal.medium;
const designs: Record<string, Palette> = {
  "1": playPalette.teal.medium,
  "2": playPalette.teal.light,
  "3": playPalette.violet.medium,
  "4": playPalette.magenta.medium,
  "5": playPalette.ochre.deep,
  "6": playPalette.rose.medium,
  "7": { ...playPalette.teal.deep, ownColor: "#fffefb" },
};
export const takuzuGroundDesign: Palette = designs[C] ?? playPalette.violet.medium;
