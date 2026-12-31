const figure = "font-sans";
const figureOutline = "[vector-effect:non-scaling-stroke]";

/** 意味と使い分けは `PUZZLE-DESIGN.md` に従う。同じ名前を、HTML の要素にも SVG の図形にも付けられる。 */
export const playPartStyles = {
  rule: `border-play-rule stroke-play-rule stroke-(length:--border-width-play-rule) fill-none ${figureOutline}`,
  strongRule: `border-play-rule-strong stroke-play-rule-strong stroke-(length:--border-width-play-rule-strong) fill-none ${figureOutline}`,
  barrier: `border-play-line stroke-play-line stroke-(length:--border-width-play-barrier) fill-none ${figureOutline}`,
  boardEdge:
    "outline-(length:--border-width-play-rule) outline-solid outline-play-rule outline-offset-[calc(var(--border-width-play-rule)/-2)]",

  touch: "bg-play-touch fill-play-touch",
  /** 載せたマウスで、押せない所のように背景へ沈ませず、明るいまま少しだけ色を付ける。 */
  touchHover:
    "hover:bg-[color-mix(in_oklab,var(--play-touch)_85%,var(--play-ground-color))]",
  outlinedTouch: `border-(length:--border-width-play-line) border-play-line bg-play-touch fill-play-touch stroke-play-line stroke-(length:--border-width-play-line) ${figureOutline}`,

  given: `${figure} font-semibold text-play-given fill-play-given`,
  own: `${figure} font-medium text-play-own fill-play-own`,
  wrong: `${figure} font-semibold text-play-wrong fill-play-wrong`,
  done: `${figure} font-medium text-play-done fill-play-done`,
  memo: `${figure} font-medium text-play-memo fill-play-memo`,
  mark: `border-play-mark stroke-play-mark stroke-(length:--border-width-play-mark) fill-none ${figureOutline}`,

  selectedFace:
    "bg-play-selected fill-play-selected [--play-own-color:var(--play-own-on-selected)] [--play-memo:var(--play-own-on-selected)]",
  relatedFace: "bg-play-related fill-play-related",
  wrongOutline: `border-play-wrong stroke-play-wrong stroke-(length:--border-width-play-wrong) fill-none ${figureOutline}`,
  wrongFace: "bg-play-wrong fill-play-wrong",
  onFilledFace: `${figure} font-semibold text-play-touch fill-play-touch`,

  slot: "bg-play-recess shadow-recess",
  hollow: "bg-play-recess shadow-recess-deep",
} as const;

/** 盤面の下のボタンの、押している間の見え方。押した瞬間に暗くし、離すと静かに戻す。 */
export const playPressClassName =
  "transition-[filter] duration-(--duration-slow) ease-settle enabled:not-aria-disabled:active:brightness-90 enabled:not-aria-disabled:active:duration-0";

/** 完成したときに、盤の変化と同時に消える、盤面の下の操作。 */
export const playClearAwayClassName =
  "animate-play-clear-away motion-reduce:animate-none motion-reduce:opacity-0";

/** 大きい数字は同じ字の太さでも線が太く見えるので、`given`・`own` の後に重ねて、小さい数字と線の太さをそろえる。 */
export const playLargeDigitClassNames = {
  given: "font-medium",
  own: "font-normal",
} as const;

/** 持ち上げた物が落とす影。CSS の `filter` の値。SVG の図形に付けると長さが図の座標で決まるので、図を囲む HTML の要素に付ける。 */
export const PLAY_LIFTED_SHADOW =
  "drop-shadow(0 6px 5px color-mix(in oklab, transparent 65%, var(--play-own-color)))";

/** 持ち上げた物を囲む線。同じ色の物の上に重なっても形が分かるよう、面と離れた明るさの色にする。SVG の図形では `outline` の太さが図の座標で決まって大きくなるので、`outline` は HTML の要素にだけ引く。 */
export const playLiftedOutlineClassNames = {
  onLightFace: `stroke-play-line stroke-(length:--border-width-play-line) outline-play-line [&:not(svg_*)]:outline-(length:--border-width-play-line) ${figureOutline}`,
  onDarkFace: `stroke-play-touch stroke-(length:--border-width-play-barrier) outline-play-touch [&:not(svg_*)]:outline-(length:--border-width-play-barrier) ${figureOutline}`,
} as const;
