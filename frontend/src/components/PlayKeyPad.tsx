import type { CSSProperties, ReactNode } from "react";

type PlayKeyPadProps = {
  legend: string;
  columns: number;
  /** `PlayKey` を並べる。 */
  children: ReactNode;
};

/** 数字などを1つ選んで入れるキーを、すき間なくつないだ1枚の板。 */
export function PlayKeyPad({ legend, columns, children }: PlayKeyPadProps) {
  return (
    <fieldset
      // 端のキーの、上と左の区切りの線だけを切り落とす。下と右は、キーに重ねる印がはみ出してよい。
      className="@container relative grid grid-cols-(--play-key-columns) [clip-path:inset(var(--border-width-play-rule)_-100vmax_-100vmax_var(--border-width-play-rule))]"
      style={
        {
          "--play-key-columns": `repeat(${columns}, minmax(0, 1fr))`,
        } as CSSProperties
      }
    >
      <legend className="sr-only">{legend}</legend>
      {children}
    </fieldset>
  );
}
