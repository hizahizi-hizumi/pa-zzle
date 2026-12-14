import type {
  HowToPlayPressHintFrame,
  HowToPlayPressHintOutline,
  HowToPlayPressHintPointer,
} from "@/components/HowToPlayPressHint";

// メモは角まで並ぶため、手がかりの枠や指でマスと札の中身を隠さない。
export const magicSquareCellHintPlacement = {
  frame: "edge",
  outline: "rounded",
  pointer: "bottom-edge",
} as const satisfies {
  frame: HowToPlayPressHintFrame;
  outline: HowToPlayPressHintOutline;
  pointer: HowToPlayPressHintPointer;
};

// メモの切り替えの鉛筆の絵に、枠や指を重ねない。
export const magicSquareControlHintPlacement = {
  frame: "outside",
  outline: "round",
  pointer: "outside-corner",
} as const satisfies {
  frame: HowToPlayPressHintFrame;
  outline: HowToPlayPressHintOutline;
  pointer: HowToPlayPressHintPointer;
};
