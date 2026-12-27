type PlayPartColor =
  | "rule"
  | "rule-strong"
  | "fixed"
  | "wall"
  | "given"
  | "recess"
  | "memo"
  | "mark"
  | "selected"
  | "related"
  | "done";

export type PlayGroundDesign = {
  groundColor: string;
  lineColor: string;
  ownColor: string;
  partColors?: Partial<Record<PlayPartColor, string>>;
};

/** 境目は、ロゴの斜めの切り口と同じく、左上から右下へ、横1に対して縦3の傾きで下りる。 */
const SPLIT_ANGLE_DEG = 90 - (Math.atan(1 / 3) * 180) / Math.PI;

/** 画面を斜めに2つの明るさに分ける。背景だけでなく、盤・物・操作にも同じ切り口が通るよう、ブラウザに色を読ませる上端と下端の帯を除く、すべての上に乗算で重ねる。 */
export function PlayGroundOverlay() {
  return (
    <div
      aria-hidden="true"
      data-play-ground-split=""
      className="pointer-events-none absolute inset-0 z-40 mix-blend-multiply"
      style={{
        // `useBrowserSurface` が濃い側の色を計算後の値で読めるよう、文字色に置いて使う。
        color: "var(--play-ground-shade)",
        backgroundImage: `linear-gradient(${SPLIT_ANGLE_DEG}deg, white calc(50% - 0.5px), currentColor calc(50% + 0.5px))`,
      }}
    />
  );
}
