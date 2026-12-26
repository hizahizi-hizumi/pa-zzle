/** 升目と赤い庭は、地の色から計算した色では砂の地と見分けにくいので、盤の中だけ濃くする。 */
export const nurikabeSceneColorClassName =
  "[--play-rule:#ab9a6e] [--play-wrong-face:color-mix(in_oklab,var(--play-board)_70%,#c92f1e)] " +
  "[--nurikabe-clay:#c4a57c] [--nurikabe-wall:#6f7b89] [--nurikabe-tile:#66717f] [--nurikabe-wall-rule:rgb(27_32_38/0.5)] [--nurikabe-wall-edge:#3e4752] [--nurikabe-ridge:#aab4be] " +
  "[--nurikabe-wall-lit:rgb(255_238_200/0.15)] [--nurikabe-wall-crest:rgb(255_252_242/0.78)] " +
  "[--nurikabe-stone:#4d5350] [--nurikabe-stone-on-moss:color-mix(in_oklab,#4d5350_76%,#a9bd7c)] [--nurikabe-clue:#fff] [--nurikabe-clue-on-moss:#eef3df] " +
  "[--nurikabe-moss:#a9bd7c] [--nurikabe-moss-rule:#667d3d] [--nurikabe-sprout:#6b8b45] [--nurikabe-sprout-on-moss:#3f5a2b] " +
  "[--nurikabe-petal:#f6bccb] [--nurikabe-stamen:#fff4c9] " +
  "[--nurikabe-shu-wall:#cf5a42] [--nurikabe-shu-tile:#bf4a34] [--nurikabe-shu-ridge:#eba08e]";
