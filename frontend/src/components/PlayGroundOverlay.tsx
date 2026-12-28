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
export const PLAY_GROUND_SPLIT_SLOPE = 3;

export const PLAY_GROUND_SPLIT_ANGLE_DEG =
  90 - (Math.atan(1 / PLAY_GROUND_SPLIT_SLOPE) * 180) / Math.PI;

/** 背景を斜めに2つの明るさに分ける。盤・物・操作の色は変えないよう、それらの下に敷く。背景を描く要素のすぐ後ろに置き、親を `isolate` にする。 */
export function PlayGroundOverlay() {
  return (
    <div
      aria-hidden="true"
      data-play-ground-split=""
      className="pointer-events-none absolute inset-0 -z-10 mix-blend-multiply"
      style={{
        // `useBrowserSurface` が濃い側の色を計算後の値で読めるよう、文字色に置いて使う。
        color: "var(--play-ground-shade)",
        backgroundImage: `linear-gradient(${PLAY_GROUND_SPLIT_ANGLE_DEG}deg, white calc(50% - 0.5px), currentColor calc(50% + 0.5px))`,
      }}
    />
  );
}
