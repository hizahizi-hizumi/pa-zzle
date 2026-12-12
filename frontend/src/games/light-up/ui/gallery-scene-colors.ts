/**
 * 夜の展示室の色。地・盤面・遊び方の図が別々の要素に描くので、それぞれの一番外の要素にこのクラスを付けて同じ色を読む。
 * - `--gallery-wall`: 展示室の壁（地）。見出しが読める明るさの漆喰
 * - `--gallery-frame`: 盤面の外枠と、マスの間の目地
 * - `--gallery-dark-floor`: 照らされていない床。明かりが届いていないことが一目で分かる暗さにする
 * - `--gallery-lit-floor`: 照らされた床。電球の光の色
 * - `--gallery-pillar` / `--gallery-pillar-ink`: 光をさえぎる柱（黒いマス）と、その数字
 * - `--gallery-bulb` / `--gallery-bulb-glow`: 電球と、そのまわりの光
 * - `--gallery-mark-dark` / `--gallery-mark-lit`: 電球を置かないと決めた印。暗い床と照らされた床のどちらでも見える濃さにする
 * - `--gallery-press`: 押した・重ねた・フォーカスしたマスの、床に重ねる色
 * - `--gallery-violation`: 照らし合う電球と、多すぎる数字の赤
 */
export const gallerySceneColorClassName =
  "[--gallery-wall:#e7e1d6] [--gallery-frame:#2a2622] " +
  "[--gallery-dark-floor:#535a66] [--gallery-lit-floor:#fbe8ad] " +
  "[--gallery-pillar:#1d1a17] [--gallery-pillar-ink:#f3eee4] " +
  "[--gallery-bulb:#ffbf2e] [--gallery-bulb-glow:rgb(255_214_102/0.55)] " +
  "[--gallery-mark-dark:#b3bac4] [--gallery-mark-lit:#a48a4e] [--gallery-press:rgb(255_255_255/0.16)] " +
  "[--gallery-violation:#e5383b]";
