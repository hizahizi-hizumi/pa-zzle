import type { Point } from "@/games/make-24/ui/worlds/world-c/hand-strokes";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

/** 使い終わった数。囲みを消した、小さな字で残る。 */
export type UsedNumber = {
  key: string;
  value: Make24WorldCard["value"];
  center: Point;
  /** 字が占める幅と高さの半分。 */
  half: Point;
  height: number;
  /** 何番目の計算で使ったか。 */
  step: number;
  role: "first" | "second";
};

/** 使った数から、できた数へ伸びる線。 */
export type TreeLine = {
  key: string;
  path: string;
  /** 線の上の点。使った数の側から並ぶ。 */
  samples: readonly Point[];
  step: number;
  role: "first" | "second";
  /** 先に選んだ数の線にだけ添える、計算の記号。 */
  sign: { text: string; center: Point } | null;
};

export type CalculationTree = { numbers: UsedNumber[]; lines: TreeLine[] };
