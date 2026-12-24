import { createSimpleSnake } from "@/games/number-snake/ui/world-trial/simple-snake";

/** 細い胴に、数字の丸が並ぶ。道の曲がりと交わりがいちばん見える。 */
export const world = createSimpleSnake({
  id: "simple-thin",
  label: "細い蛇",
  page: "#dfe3ec",
  board: "#f6f7fb",
  grid: { kind: "dots", color: "#d3d8e4" },
  body: { width: 28, color: "#f5c565", doneColor: "#ef9410" },
  given: { fill: "#2d3f63", ink: "#ffffff" },
  placed: { fill: "#fbdc9a", ink: "#2d3f63" },
  spotRadius: 31,
  head: { fill: "#ef9410", ink: "#1f2c48" },
  ring: "#2f7fd6",
  separated: { fill: "#d2452f", ink: "#ffffff" },
  pad: "#f6f7fb",
  focus: "#1c2430",
});
