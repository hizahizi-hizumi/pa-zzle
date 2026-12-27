import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { knownKanaWeightClassName } from "@/games/kotoba-ate/ui/kana-font";

type KotobaAteWordMarkAppearance = {
  kana: string;
  ring: string | null;
};

type KotobaAteKeyMarkAppearance = {
  kana: string;
  disc: string | null;
};

const ringLine = "border-(length:--border-width-play-line) border-play-given";

/** 大きさは、場所まで分かった文字を1とした比で決める。 */
export const kotobaAteWordMarkAppearances = {
  exact: { kana: `${knownKanaWeightClassName} text-play-given`, ring: null },
  elsewhere: {
    kana: "font-semibold text-play-given text-[0.8em]",
    ring: `size-[1.54em] rounded-full ${ringLine}`,
  },
  absent: { kana: "font-normal text-play-done text-[0.95em]", ring: null },
} as const satisfies Record<KotobaAteMark, KotobaAteWordMarkAppearance>;

export const kotobaAteKeyMarkAppearances = {
  exact: {
    kana: `${knownKanaWeightClassName} text-play-touch`,
    disc: "bg-play-given",
  },
  elsewhere: { kana: "font-semibold text-play-given", disc: ringLine },
  absent: { kana: "font-normal text-play-done", disc: null },
  unused: { kana: "font-semibold text-play-own", disc: null },
} as const satisfies Record<
  KotobaAteMark | "unused",
  KotobaAteKeyMarkAppearance
>;
