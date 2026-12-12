/**
 * 墨と紙の色。地・盤面・遊び方の図が別々の要素に描くので、それぞれの一番外の要素にこのクラスを付けて同じ色を読む。
 * - `--nurikabe-desk`: 紙を置いた机（地）。見出しが読める明るさに留める
 * - `--nurikabe-paper`: 盤面の紙
 * - `--nurikabe-rule`: マスの間の罫。つながった海の間は、海が上から塗る
 * - `--nurikabe-frame`: 盤面の縁
 * - `--nurikabe-ink`: 塗った海・島の印・数字の墨
 * - `--nurikabe-ink-faded`: ちょうどで閉じた島の数字の薄墨
 * - `--nurikabe-shu`: 決まりに反したところを直す朱
 * - `--nurikabe-shu-wash`: 決まりに反した島のマスの紙。紙に朱を薄く差した色
 * - `--nurikabe-sea`: 解き終えて、つながった海に水が満ちた色
 */
export const nurikabeSceneColorClassName =
  "[--nurikabe-desk:#e4ddcf] [--nurikabe-paper:#fbf8f1] [--nurikabe-rule:#ddd4c2] [--nurikabe-frame:#9b907c] " +
  "[--nurikabe-ink:#1f1c19] [--nurikabe-ink-faded:#b3a998] " +
  "[--nurikabe-shu:#d4381c] [--nurikabe-shu-wash:#f5d9cf] " +
  "[--nurikabe-sea:#1d4f86]";
