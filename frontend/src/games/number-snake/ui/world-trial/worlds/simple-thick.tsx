import { createSimpleSnake } from "@/games/number-snake/ui/world-trial/simple-snake";

/** マスの6割の太い胴。最初から見えている数字は、蛇の濃い斑点になる。 */
export const world = createSimpleSnake({
  id: "simple-thick",
  label: "太い蛇",
  page: "#dde7dd",
  board: "#f5f8f1",
  grid: { kind: "dots", color: "#cfdccd" },
  body: { width: 48, color: "#a9d8a4", doneColor: "#5fbb68" },
  given: { fill: "#2c6b4f", ink: "#ffffff" },
  placed: { fill: null, ink: "#1d4635" },
  spotRadius: 30,
  head: { fill: "#2c6b4f", ink: "#ffffff" },
  ring: "#d96f0a",
  separated: { fill: "#d2452f", ink: "#ffffff" },
  pad: "#f5f8f1",
  focus: "#1c2430",
});
