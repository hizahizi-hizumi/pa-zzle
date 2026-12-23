import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";

export type KotobaAteMarkAppearance = {
  kana: string;
  ring: string | null;
};

const knownKana = "font-extrabold text-(--kotoba-known)";
const absentKana = "font-normal text-(--kotoba-absent)";

export const kotobaAteWordMarkAppearances = {
  exact: { kana: knownKana, ring: null },
  elsewhere: {
    kana: "font-semibold text-(--kotoba-known) text-[0.82em]",
    ring: "size-[1.45em] rounded-full border-[0.075em] border-current",
  },
  absent: { kana: absentKana, ring: null },
} as const satisfies Record<KotobaAteMark, KotobaAteMarkAppearance>;

export const kotobaAteKeyMarkAppearances = {
  exact: {
    kana: "bg-(--kotoba-known) font-bold text-(--kotoba-on-known)",
    ring: null,
  },
  elsewhere: {
    kana: "font-bold text-(--kotoba-known)",
    ring: "border-2 border-current",
  },
  absent: { kana: absentKana, ring: null },
  unused: { kana: "font-bold text-(--kotoba-key-ink)", ring: null },
} as const satisfies Record<KotobaAteMark | "unused", KotobaAteMarkAppearance>;
