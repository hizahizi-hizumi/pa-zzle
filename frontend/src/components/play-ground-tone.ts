/** プレイ画面とチュートリアルの、ゲームの地の明るさ。 */
export type PlayGroundTone = "light" | "dark";

/** 地の上に直に置く共通UIの色を、地の明るさに合わせる。 */
export const playGroundToneClassNames = {
  light: undefined,
  // 控えめな文字は、黒に近い面のための灰色では色の付いた地に沈むので、地を透かした白にする。
  dark: "dark text-foreground [--muted-foreground:rgb(255_255_255/0.78)]!",
} as const satisfies Record<PlayGroundTone, string | undefined>;
