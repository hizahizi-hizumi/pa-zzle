/**
 * 押せるマスのボタンの見た目。押したとき・マウスを重ねたとき・フォーカスしたときの地と輪郭を、盤面と遊び方の図で同じにする。
 * 最初からある数字のマス（`aria-disabled`）と押せない盤面（`disabled`）では、地を変えない。
 */
export const takuzuCellButtonClassName =
  "touch-manipulation select-none outline-none transition-colors duration-(--duration-fast) focus-visible:z-10 focus-visible:bg-(--terminal-press) focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-(--terminal-typed)/70 disabled:cursor-default enabled:not-aria-disabled:hover:bg-(--terminal-press)/60 enabled:not-aria-disabled:active:bg-(--terminal-press)";

/**
 * 押せない図で、そのコマで押したマスに付ける見た目。本番の盤面でキーボードで選んでいるマス（フォーカスしたマス）と同じ地と輪郭にする。
 * `takuzuCellButtonClassName` の `focus-visible:` の見た目と同じ値にする。
 */
export const takuzuCurrentCellClassName =
  "z-10 bg-(--terminal-press) outline-2 outline-solid -outline-offset-2 outline-(--terminal-typed)/70";
