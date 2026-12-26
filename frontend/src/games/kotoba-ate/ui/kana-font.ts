import "@fontsource/m-plus-2/800.css";

/** 場所まで分かった文字の太さ。アプリの書体は 700 までしか読み込まず、`font-ui` のままでは太い方が出ない。 */
export const knownKanaFontClassName =
  'font-extrabold [font-family:"M_PLUS_2","M_PLUS_2_Subset",sans-serif]';

/** 書体の字面は行の箱の中で下に寄っているので、まわりの丸やマスのまん中へ上げる。 */
export const kanaCenteringClassName = "relative -top-[0.066em]";
