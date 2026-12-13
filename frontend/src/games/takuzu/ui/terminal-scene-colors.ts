/**
 * 80年代のパソコンの筐体と画面の色。地・盤面・遊び方の図・数字が別々の要素に描くので、
 * それぞれの一番外の要素にこのクラスを付けて同じ色を読む。
 * - `--terminal-case`: 生成りの樹脂の筐体（地）。見出しが読める明るさに留める
 * - `--terminal-bezel`: 画面のまわりの縁
 * - `--terminal-bezel-strong`: 遊び方の図で、今の姿を示す図の縁
 * - `--terminal-screen`: 画面の地
 * - `--terminal-cursor`: 空いたマスの、入力を待つ下線
 * - `--terminal-given` / `--terminal-typed`: 最初からある数字と打った数字。どちらも蛍光体の緑で、打った数字を明るく光らせて分ける
 * - `--terminal-press`: 押した・重ねた・フォーカスしたマスの地
 * - `--terminal-run`: 同じ数字が3つ続いたマスの地
 */
export const terminalSceneColorClassName =
  "[--terminal-case:#d9d0bc] [--terminal-bezel:#b9ae95] [--terminal-bezel-strong:#6f6551] " +
  "[--terminal-screen:#0e1c15] [--terminal-cursor:rgb(124_242_160/0.16)] " +
  "[--terminal-given:#6fe398] [--terminal-typed:#eafff1] " +
  "[--terminal-press:#22402f] [--terminal-run:rgb(255_86_110/0.42)]";
