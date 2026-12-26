/** 濃い船・淡い空白・海のどれの上でも見えるよう、濃い枠の内側に白い枠を重ねる。マウスで押した所には、間違いの印に見えないよう枠を出さない。 */
export const boardFocusClassName =
  "outline-none focus-visible:z-10 not-in-data-focused-by-mouse:focus-visible:shadow-[inset_0_0_0_3px_white] not-in-data-focused-by-mouse:focus-visible:outline-3 not-in-data-focused-by-mouse:focus-visible:outline-play-given not-in-data-focused-by-mouse:focus-visible:outline-solid";
