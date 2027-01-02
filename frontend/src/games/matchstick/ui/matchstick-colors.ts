export const matchstickColors = {
  // `--play-own` のままでは、棒の頭の `--play-line` と明るさが近く、どちらが頭かが分からない。
  movedStick:
    "color-mix(in oklab, var(--play-own-color) 80%, var(--play-ground-color))",
  // 火の色は本物で決まっていて、背景の木の色と色相も近い。
  flame: "#e8641b",
} as const;
