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

/** キーを載せる地。明るい箱のキーと、黒い表示板の上の箱の無いキーがある。 */
export type KotobaAteKeyGround = "light" | "dark";

export const kotobaAteKeyAppearances = {
  light: {
    exact: exactAppearance,
    elsewhere: { surface: "", disc: elsewhereDisc, kana: elsewhereKana },
    absent: { surface: "bg-[#c9c8c3]", disc: null, kana: "text-[#7d7d79]" },
    unused: { surface: "", disc: null, kana: "text-[#23262b]" },
  },
  dark: {
    exact: exactAppearance,
    elsewhere: { surface: "", disc: elsewhereDisc, kana: elsewhereKana },
    absent: { surface: "", disc: null, kana: "text-[#7d828a]" },
    unused: { surface: "", disc: null, kana: "text-[#e9eae6]" },
  },
} as const satisfies Record<
  KotobaAteKeyGround,
  Record<KotobaAteMark | "unused", KotobaAteMarkAppearance>
>;
