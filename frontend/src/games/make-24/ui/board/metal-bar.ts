import type { Make24BoardRect } from "@/games/make-24/ui/board/board-geometry";

export type MetalBarTone = "silver" | "cold" | "hot" | "molten" | "gold";

export type MetalBarSize = Pick<Make24BoardRect, "width" | "height">;

/** 上の面のまわりに見える斜面の幅（盤面の幅に対する cqw）。 */
export const METAL_BAR_BEVEL = 3.4;

export const METAL_BAR_CORNER_RADIUS = 1.6;

export const metalBarToneFills = {
  silver: {
    top: "fill-(--workshop-silver-top)",
    left: "fill-(--workshop-silver-left)",
    right: "fill-(--workshop-silver-right)",
    bottom: "fill-(--workshop-silver-bottom)",
    plate: "fill-(--workshop-silver-plate)",
  },
  cold: {
    top: "fill-(--workshop-cold-top)",
    left: "fill-(--workshop-cold-left)",
    right: "fill-(--workshop-cold-right)",
    bottom: "fill-(--workshop-cold-bottom)",
    plate: "fill-(--workshop-cold-plate)",
  },
  // 選んだ地金は縁から焼け始める。数を読む上の面は、熱する前のままにする。
  hot: {
    top: "fill-(--workshop-hot-top)",
    left: "fill-(--workshop-hot-left)",
    right: "fill-(--workshop-hot-right)",
    bottom: "fill-(--workshop-hot-bottom)",
    plate: "fill-(--workshop-silver-plate)",
  },
  molten: {
    top: "fill-(--workshop-molten-top)",
    left: "fill-(--workshop-molten-left)",
    right: "fill-(--workshop-molten-right)",
    bottom: "fill-(--workshop-molten-bottom)",
    plate: "fill-(--workshop-molten-plate)",
  },
  gold: {
    top: "fill-(--workshop-gold-top)",
    left: "fill-(--workshop-gold-left)",
    right: "fill-(--workshop-gold-right)",
    bottom: "fill-(--workshop-gold-bottom)",
    plate: "fill-(--workshop-gold-plate)",
  },
} as const satisfies Record<MetalBarTone, Record<string, string>>;
