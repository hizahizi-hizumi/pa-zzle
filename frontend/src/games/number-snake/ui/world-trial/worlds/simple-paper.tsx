import { createSimpleSnake } from "@/games/number-snake/ui/world-trial/simple-snake";

/** 白い盤と細い線に、淡い胴が1本だけ延びる。数字の濃さで、最初からの数字と置いた数字を分ける。 */
export const world = createSimpleSnake({
  id: "simple-paper",
  label: "白い盤の蛇",
  page: "#e8e6ef",
  board: "#ffffff",
  grid: { kind: "lines", color: "#d9d7e0" },
  body: { width: 50, color: "#c9e6dc", doneColor: "#86d3b8" },
  given: { fill: null, ink: "#101216", weight: 800 },
  placed: { fill: null, ink: "#0d6a56", weight: 600 },
  spotRadius: 30,
  head: { fill: "#0f5c4b", ink: "#ffffff" },
  ring: "#d96f0a",
  separated: { fill: "#d2452f", ink: "#ffffff" },
  pad: "#ffffff",
  focus: "#1c2430",
});
