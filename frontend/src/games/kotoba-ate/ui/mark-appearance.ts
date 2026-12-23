import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";

export type KotobaAteMarkAppearance = {
  surface: string;
  disc: string | null;
  kana: string;
};

const exactAppearance = {
  surface: "bg-[#2f7bdc]",
  disc: null,
  kana: "text-white",
} as const satisfies KotobaAteMarkAppearance;

const elsewhereDisc = "bg-[#f3a23c]";
const elsewhereKana = "text-[#23262b]";

export const kotobaAteFlapMarkAppearances = {
  exact: exactAppearance,
  elsewhere: {
    surface: "bg-[#363b42]",
    disc: elsewhereDisc,
    kana: elsewhereKana,
  },
  absent: { surface: "bg-[#2a2e33]", disc: null, kana: "text-[#868b92]" },
} as const satisfies Record<KotobaAteMark, KotobaAteMarkAppearance>;

export const kotobaAteKeyMarkAppearances = {
  exact: exactAppearance,
  elsewhere: {
    surface: "bg-[#fbfaf6]",
    disc: elsewhereDisc,
    kana: elsewhereKana,
  },
  absent: { surface: "bg-[#c9c8c3]", disc: null, kana: "text-[#7d7d79]" },
} as const satisfies Record<KotobaAteMark, KotobaAteMarkAppearance>;

export const kotobaAteUnusedKeyAppearance = {
  surface: "bg-[#fbfaf6]",
  disc: null,
  kana: "text-[#23262b]",
} as const satisfies KotobaAteMarkAppearance;
