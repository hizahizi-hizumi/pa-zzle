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
      // 縁は、キーの面・区切りの線・へこみの光に覆われないよう、キーの後に重ねて引く。
      className="relative grid grid-cols-(--play-key-columns) bg-play-touch @container after:pointer-events-none after:absolute after:inset-0 after:border-(length:--border-width-play-line) after:border-play-line"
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
